# type: ignore
import ast
import os
import uuid
from datetime import datetime
from enum import Enum

import cloudinary
import cloudinary.api
import cloudinary.uploader
import pydantic
import yaml
from dotenv import load_dotenv
from pydantic import BaseModel, Field
from sqlalchemy import (
    DECIMAL,
    JSON,
    Boolean,
    Column,
    DateTime,
    Double,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    create_engine,
)
from sqlalchemy.inspection import inspect
from sqlalchemy.orm import declarative_base, scoped_session, sessionmaker
from typing_extensions import List, Optional

from exceptions import ConfigException, DependencyException
from extensions import Base

CLOUD_NAME = os.getenv("CLOUDINARY_CLOUD_NAME")
API_KEY = os.getenv("CLOUDINARY_API_KEY")
API_SECRET = os.getenv("CLOUDINARY_API_SECRET")

cloudinary.config(
    cloud_name=CLOUD_NAME,
    api_key=API_KEY,
    api_secret=API_SECRET,
)

CONFIG_PATH = "obj_models/base_models.yaml"


class BaseDoc(BaseModel):
    class_type: str = Field(
        ...,
        description="Type of document, fill in with the tool name you are calling, i.e. if you are calling PurchaseInvoice, this field is 'PurchaseInvoice'",
    )


class DocumentStatus(str, Enum):
    pending = "pending"
    rejected = "rejected"
    accepted = "accepted"


class BaseTable:
    """
    Defines the base format of each table entry
    """

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    # timestamp
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)
    deleted_at = Column(DateTime, nullable=True)
    class_type = Column(String(20), default="NaN")

    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)

    # Cloudinary Link
    cloud_url = Column(Text)

    @classmethod
    def upload_image(cls, file_stream) -> str:
        """
        Returns the cloudinary url to the cloud_url field
        """
        file_stream.seek(0)
        response = cloudinary.uploader.upload(file=file_stream)
        return str(response["secure_url"])

    def to_dict(self):
        return {c.key: getattr(self, c.key) for c in inspect(self).mapper.column_attrs}


class BaseLog(BaseTable):
    """
    Defines the base logging format
    """

    status = Column(String(10), default=DocumentStatus.pending)


###########################################################################################
# TODO: Migrate this to the dynamic model creation
# * ideas: maybe a transaction flag to indicate that the table
# * has a transaction table.


class BaseTransaction(BaseTable):
    ref_number = Column(String(255), primary_key=False, unique=False, nullable=False)
    trans_date = Column(DateTime, primary_key=True)
    currency = Column(String(5), primary_key=False)
    payment = Column(Double, primary_key=False, nullable=True)
    payment_remaining = Column(Double, primary_key=False, nullable=True)
    trans_desc = Column(String(4096), primary_key=False, nullable=True)


class BaseTransactionModel(BaseDoc):
    ref_number: str = Field(
        ..., description="Reference number for the invoice being paid."
    )
    currency: str = Field(
        ..., description="Currency for the payment (using 3 digit code (i.e. USD))"
    )
    payment: float = Field(
        ..., description="Amount made towards the payment (how much money was paid)"
    )


###########################################################################################


class ModelGenerator:
    """
    Base class for model generation. Subclasses inheritting from this class
    would implement different table formats, but generally keep the same
    pydantic formatting.
    """

    def __init__(self, config_path=CONFIG_PATH, base_model=BaseModel):
        """
        Constructs both Pydantic and SQLalchemy models from
        the model specified in base_model.yaml
        """

        # pydantic models are stored here
        # this is a dict<keyword -> pydantic model>
        self.pydantic_models: dict[str, type[BaseModel]] = {}
        self._lower_to_proper_case_map: dict[str, str] = {}

        self.base_model = base_model
        with open(config_path, "r") as f:
            self.yaml_dict = yaml.load(f, yaml.SafeLoader)

        self._generate_pydantic_classes()
        self._generate_sql_alchemy_classes()

        for key in self.pydantic_models.keys():
            # Also check if key is unique
            proper = self._lower_to_proper_case_map.get(key)
            if proper is not None:
                raise ConfigException(
                    "Cannot have two types with the same name (case insesitive)!"
                )

            self._lower_to_proper_case_map[key.lower()] = key

    def _get_type_hint(self, raw_type: str, namespace):
        """
        Helper method to securely parse raw type,
        returns the python typehint/class for the datatype.

        If dependencies are not found, throws a DependencyException
        """
        try:
            expr_ast = ast.parse(raw_type, mode="eval")
            code_obj = compile(expr_ast, "<string>", "eval")
            return eval(code_obj, {"__builtins__": {}}, namespace)
        except Exception as e:
            raise ConfigException(f"Error processing type string {raw_type}") from e

    def _compile_pydantic_class(self, namespace, cname, cargs):
        class_deps = cargs["deps"]
        if class_deps == "None":
            class_deps = []

        # Must be a list
        if not isinstance(class_deps, list):
            raise ConfigException(
                "SyntaxError: Dependency field must be a list of fields"
            )

        # Resolve dependency of each class
        for dep_cname in class_deps:
            if dep_cname not in namespace:
                try:
                    self._compile_pydantic_class(
                        namespace, dep_cname, self.yaml_dict[dep_cname]
                    )
                except Exception as e:
                    raise DependencyException(
                        f"Error compiling dependency {dep_cname}"
                    ) from e

        # After resolving dependency, create pydantic model
        pydantic_fields = {}
        class_fields = cargs.get("fields", {}) or {}
        for field_name, field_args in class_fields.items():
            type_hint = self._get_type_hint(field_args["type"], namespace)
            pydantic_fields[field_name] = (
                type_hint,
                Field(..., description=field_args["description"]),
            )

        namespace[cname] = pydantic.create_model(
            f"{cname}",
            __base__=self.base_model,
            **pydantic_fields,
            __doc__=cargs.get("doc"),
        )

        if not cargs["subtype"]:
            self.pydantic_models[cname] = namespace[cname]

    def _generate_pydantic_classes(self):
        # Start with built in types
        namespace = {
            "datetime": str,
            "int": int,
            "float": float,
            "bool": bool,
            "str": str,
            "list": list,
            "dict": dict,
            "set": set,
        }

        for cname in self.yaml_dict:
            if cname not in namespace:
                self._compile_pydantic_class(namespace, cname, self.yaml_dict[cname])

    def _create_sql_alchemy_fields(self, raw_fields):
        type_to_coltype = {
            "datetime": DateTime,
            "int": Integer,
            "float": Float,
            "bool": Boolean,
            "str": String(255),
        }

        fields = {}
        for field, field_args in raw_fields.items():
            raw_type = field_args["type"]
            sql_type = type_to_coltype.get(raw_type, JSON)
            col = Column(sql_type, **field_args["sql_flags"])
            fields[field] = col

        return fields

    def _generate_sql_alchemy_classes(self):
        raise NotImplementedError("Implement Format Type!")

    def get_pydantic_class(self, key: str):
        key = key.lower()
        proper_case = self._lower_to_proper_case_map[key]
        return self.pydantic_models[proper_case]

    def bind_engine(self, engine):
        Base.metadata.create_all(bind=engine)


class TransactionModels(ModelGenerator):
    """
    Used for transaction type documents (i.e. extracting date, payment amount,
    and reference number.)
    """

    transaction_models = {}

    def __init__(self, CONFIG_PATH="obj_models/transaction_models.yaml"):
        super().__init__(CONFIG_PATH, BaseTransactionModel)

    def get_transaction_model(self, key: str):
        key = key.lower()
        proper_case = self._lower_to_proper_case_map[key]
        return self.transaction_models[proper_case]

    def _generate_sql_alchemy_classes(self):
        for cname, cargs in self.yaml_dict.items():
            if cargs["subtype"]:
                continue

            transaction_fields = self._create_sql_alchemy_fields(
                cargs.get("fields", {}) or {}
            )

            if cname != "Others":
                transaction_fields["ref_number"] = Column(
                    String(255), primary_key=True, unique=False, nullable=False
                )

            TransactionTable = type(
                f"{cname}Transaction",
                (BaseTransaction, Base),
                {
                    "__tablename__": f"{cname.lower()}transactions",
                    "__table_args__": {"extend_existing": True},
                    **transaction_fields,
                },
            )

            self.transaction_models[cname] = TransactionTable


# TODO: Subclass this!
class DocModels(ModelGenerator):
    """
    Parse YAML file to construct SQL tables and pydantic base models.
    """

    # SQLAlchemy model for log table.
    db_log_models = {}

    def __init__(self, config_path=CONFIG_PATH):
        """
        Constructs both Pydantic and SQLalchemy models from
        the model specified in base_model.yaml
        """
        super().__init__(config_path, BaseDoc)
        # self._generate_pydantic_classes()
        # self._generate_sql_alchemy_classes()

    def _generate_sql_alchemy_classes(self):

        for cname, cargs in self.yaml_dict.items():
            if cargs["subtype"]:
                continue

            raw_fields = cargs.get("fields", {}) or {}

            log_fields = self._create_sql_alchemy_fields(raw_fields)
            LogTable = type(
                f"{cname}Log",
                (BaseLog, Base),
                {
                    "__tablename__": f"log_{cname.lower()}",
                    "__table_args__": {"extend_existing": True},
                    **log_fields,
                },
            )

            self.db_log_models[cname] = LogTable

    def get_log_model(self, key: str):
        key = key.lower()
        proper_case = self._lower_to_proper_case_map[key]
        return self.db_log_models[proper_case]

    def bind_engine(self, engine):
        Base.metadata.create_all(bind=engine)
