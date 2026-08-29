# type: ignore
import os
import uuid
from datetime import datetime
from enum import Enum
from io import BytesIO
from typing import List

import alembic
import alembic.command
import alembic.config
import requests
from dotenv import load_dotenv
from flask import Blueprint, Flask, jsonify, redirect, request, send_file
from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    DateTime,
    Float,
    Integer,
    String,
    Text,
    case,
    create_engine,
    func,
)
from sqlalchemy.inspection import inspect
from sqlalchemy.orm import declarative_base, sessionmaker

import extensions
from extensions import Base, engine_db, session_local
from model_constructor import (
    BaseLog,
    BaseTable,
    BaseTransaction,
    DocModels,
    TransactionModels,
)
from models.token_model import Company
from utils.accurate_token_manager import get_current_token, save_or_update_token
from utils.accurate_utils import (
    create_customer_in_accurate,
    create_item_in_accurate,
    create_vendor_in_accurate,
    ensure_other_cost_coas,
    ensure_pph_accounts,
    find_or_create_related_coa_with_gpt,
    get_accurate_session_id,
    get_all_expense_coas,
    search_customer_in_accurate,
    search_item_in_accurate,
    search_vendor_in_accurate,
)
from utils.util import clean_value_to_float, value_to_float_keep_sign

PAYMENT_THRESHOLD = 1e-2


def upload_cloudinary_image(img_bytes):
    # Menggunakan BytesIO untuk mengubah img_bytes ke format file-like
    img_file = BytesIO(img_bytes)

    # Upload gambar ke Cloudinary
    response = cloudinary.uploader.upload(img_file, resource_type="image")

    # Mendapatkan URL dari gambar yang diupload
    image_url = response["secure_url"]

    return str(image_url)


###########################################################################################
# Document Status


class DocumentType(str, Enum):
    """
    Types of documents that can be classified:
    - INV: Invoice
    - PMT: Payment Slip
    - BNK: Bank Statement
    - PURC: Purchase ORder
    """

    # To add more categories, add both in the docstring and the enum fields.

    INV = "INV"
    PMT = "PMT"
    BNK = "BNK"
    PURC = "PURC"


class DocumentStatus(str, Enum):
    pending = "pending"
    rejected = "rejected"
    accepted = "accepted"


class InvoicePaymentStatus(str, Enum):
    NOT_PAID = "NOT_PAID"
    PAID = "PAID"
    OVERPAID = "OVERPAID"


load_dotenv()

# # Load DB credentials from .env
# DB_USER = os.getenv("DB_USER")
# DB_PASSWORD = str(os.getenv("DB_PASSWORD")).replace("@", "%40").replace("%23", "#")
# DB_HOST = os.getenv("DB_HOST")
# DB_NAME = os.getenv("DB_NAME")
# DB_PORT = os.getenv("DB_PORT")

# # Construct URI
# db_uri = f"mysql+mysqlconnector://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"
# # db_uri = "mysql+pymysql://kenrickmh:F5n9t0f5k!@localhost/flask_db"
# # SQLAlchemy Engine Setup
# engine = create_engine(
#     db_uri,
#     pool_size=10,
#     max_overflow=20,
#     pool_recycle=1800,
#     pool_timeout=30,
#     pool_pre_ping=True,
# )

# SessionLocal = scoped_session(
#     sessionmaker(autocommit=False, autoflush=False, expire_on_commit=False, bind=engine)
# )

engine = engine_db
# Session factory provided by ``extensions``. Each call to ``SessionLocal()``
# will create an independent database session.
SessionLocal = session_local


class DocumentDB:
    def __init__(
        self,
        doc_gen: DocModels,
        trans_gen: TransactionModels,
        app=None,
        run_migration: bool = False,
    ):
        """Create the database bindings.

        Parameters
        ----------
        doc_gen : DocModels
            Dynamic document model generator.
        trans_gen : TransactionModels
            Dynamic transaction model generator.
        run_migration : bool, optional
            If ``True`` alembic migrations are executed during
            initialization. Defaults to ``False`` so that migrations
            are performed only when explicitly requested.
        """

        # Buat table saat inisialisasi (hanya untuk dev/test)
        Base.metadata.create_all(bind=engine)
        doc_gen.bind_engine(engine)
        trans_gen.bind_engine(engine)
        self.doc_maps = doc_gen
        self.trans_gen = trans_gen

        # Update tables when requested
        if run_migration:
            self._initiate_alembic_migration()

    def _initiate_alembic_migration(self):

        # Get config file
        cfg_path = os.path.join(os.path.dirname(__file__), "alembic.ini")
        alembic_cfg = alembic.config.Config(cfg_path)
        alembic_cfg.set_main_option("sqlalchemy.url", extensions.db_uri)
        alembic_cfg.attributes["target_metadata"] = Base.metadata

        try:
            alembic.command.upgrade(alembic_cfg, "head")
        except alembic.util.exc.CommandError as exc:
            if "Can't locate revision" in str(exc):
                # Database revision missing from local migration scripts.
                # Mark the current database state as up-to-date.
                alembic.command.stamp(alembic_cfg, "head")
            else:
                raise

        alembic.command.revision(
            alembic_cfg, message="add dynamic fields", autogenerate=True
        )
        alembic.command.upgrade(alembic_cfg, "head")

    def store_log(self, document_log: BaseLog):
        doc_type = document_log.class_type
        session = SessionLocal()

        try:
            # Prevent duplicate invoice number on production for
            # PurchaseInvoice and SalesInvoice
            if (
                os.getenv("FLASK_ENV") == "production"
                and doc_type in {"PurchaseInvoice", "SalesInvoice"}
                and document_log.invoice_number
            ):
                LogClass = self.doc_maps.get_log_model(doc_type)
                exists = (
                    session.query(LogClass)
                    .filter(
                        func.lower(LogClass.invoice_number)
                        == document_log.invoice_number.lower()
                    )
                    .first()
                )
                if exists:
                    print(
                        f"[DUPLICATE] {doc_type} {document_log.invoice_number} already exists"
                    )
                    return False

            session.add(document_log)
            session.commit()
            return True
        except Exception as e:
            session.rollback()
            print(f"[ERROR] Failed to store {doc_type}:", e)
            return False
        finally:
            session.close()

    def get_company_by_id(self, company_id: int):
        session = SessionLocal()
        try:
            return session.query(Company).filter(Company.id == company_id).first()
        finally:
            session.close()

    def get_company_by_name(self, name: str, database_id: int | None = None):
        session = SessionLocal()
        try:
            query = session.query(Company).filter(
                func.lower(Company.company_name) == name.lower()
            )
            if database_id is not None:
                query = query.filter(Company.database_id == database_id)
            return query.first()
        finally:
            session.close()

    def search_company_by_name(self, name: str, database_id: int | None = None):
        """
        Cari satu perusahaan berdasarkan nama (case-insensitive).
        :param name: nama perusahaan yang ingin dicari
        :return: dict dengan company_name dan company_desc atau None jika tidak ditemukan
        """
        session = SessionLocal()
        print("[SEARCH COMPANY FUNCTION]:", name)
        try:
            query = session.query(Company).filter(
                func.lower(Company.company_name) == name.lower()
            )
            if database_id is not None:
                query = query.filter(Company.database_id == database_id)
            company = query.first()

            if company:
                return {
                    "id": company.id,
                    "company_name": company.company_name,
                    "company_desc": company.company_desc,
                }
            return None
        except Exception as e:
            print(f"[ERROR] Failed to search company: {e}")
            return None
        finally:
            session.close()

    def get_log_purchase_invoice_details_by_ids(self, ids: List[str], session):

        # try:
        LogClass = self.doc_maps.db_log_models["PurchaseInvoice"]
        invoices = session.query(LogClass).filter(LogClass.id.in_(ids)).all()
        return invoices
        # finally:
        #     session.close()

    def get_log_sales_invoice_details_by_ids(self, ids: List[str], session):

        # try:
        LogClass = self.doc_maps.db_log_models["SalesInvoice"]
        invoices = session.query(LogClass).filter(LogClass.id.in_(ids)).all()
        return invoices
        # finally:
        #     session.close()

    def insert_purchase_invoice_to_accurate(self, invoice_ids: List[str], session):
        try:
            if not invoice_ids:
                result = [{"response": {"s": False, "d": "No invoice found"}}]
                return result

            invoices = self.get_log_purchase_invoice_details_by_ids(
                invoice_ids, session
            )
            invoices = invoices[0]
            is_vat_flag = getattr(invoices, "is_vat", False)

            company = self.get_company_by_id(invoices.company_id)
            firm_name = company.company_name if company else ""
            firm_desc = company.company_desc if company else ""

            # Validate that we have items to process
            if not invoices.items or len(invoices.items) == 0:
                result = [{"response": {"s": False, "d": "No items found in invoice"}}]
                return result

            # validate that vendor name is not empty
            vendor_info = invoices.firms_name
            vendor_name = (
                vendor_info.get("name") if isinstance(vendor_info, dict) else vendor_info
            )

            if not vendor_name:
                result = [{"response": {"s": False, "d": "Vendor name is empty"}}]
                return result

            # check and create vendor in accurate
            vendor_no = search_vendor_in_accurate(vendor_name, invoices.company_id)

            if not vendor_no:
                vendor_payload = (
                    vendor_info if isinstance(vendor_info, dict) else {"name": vendor_name}
                )
                vendor_no = create_vendor_in_accurate(
                    vendor_payload, invoices.invoice_date, invoices.company_id
                )
                if not vendor_no:
                    result = [
                        {
                            "response": {
                                "s": False,
                                "d": "Error accurate: Insert vendor into accurate failed",
                            }
                        }
                    ]
                    return result

            # Step 3: Process each item
            processed_items = []

            for item in invoices.items:
                print(f"Processing item: {item.get('item_name', '')}")
                item_name = item.get("item_name", "")

                # Search for existing item
                item_no = search_item_in_accurate(item_name, invoices.company_id)

                if not item_no:
                    # Item doesn't exist, create it with proper COA mapping
                    print(f"Item '{item_name}' not found, creating new item...")

                    item_no = create_item_in_accurate(
                        item, firm_name, firm_desc, use_ppn=is_vat_flag, company_id=invoices.company_id
                    )

                    if not item_no:
                        result = [
                            {
                                "response": {
                                    "s": False,
                                    "d": f"Could not create item: {item_name}",
                                }
                            }
                        ]
                        return result

                    print(f"✅ Created new item '{item_name}' with number: {item_no}")
                else:
                    print(
                        f"✅ Found existing item '{item_name}' with number: {item_no}"
                    )

                processed_items.append(
                    {
                        "itemNo": item_no,
                        "unitPrice": float(item["unit_item_price"]),
                        "quantity": item["item_qty"],
                    }
                )

            # Dapatkan token, session, dan host dari Accurate
            accurate_session, status_code = get_accurate_session_id(company_id=invoices.company_id)
            if status_code != 200:
                result = [
                    {
                        "response": {
                            "s": False,
                            "d": "Error accurate: can't get session from accurate",
                        }
                    }
                ]
                return result

            token = accurate_session.get("access_token")
            session_id = accurate_session.get("session")
            host = accurate_session.get("host")

            headers = {
                "Authorization": f"Bearer {token}",
                "X-Session-ID": session_id,
                "Content-Type": "application/json",
            }

            results = []
            detail_items = processed_items

            # detail expense
            EXCLUDED_TAXES = {
                "vat",
                "value added tax",
                "ppn",
                "pajak pertambahan nilai",
            }

            detail_expenses = []

            # Combine tax and other_costs into unified list
            combined_expenses = []

            for expense in invoices.tax:
                if expense["tax_type"].lower() not in EXCLUDED_TAXES:
                    combined_expenses.append(
                        {
                            "name": expense["tax_type"],
                            "amount": expense["tax_amount"],
                            "type": "tax",
                        }
                    )

            for expense in invoices.other_costs:
                combined_expenses.append(
                    {
                        "name": expense["other_cost_type"],
                        "amount": expense["other_cost_amount"],
                        "type": "other",
                    }
                )

            print("Line 437")

            # Loop through unified expenses
            for expense in combined_expenses:
                print("Line 441")

                # Fetch fresh COA list for each expense to ensure we have the latest data
                all_coas = get_all_expense_coas(invoices.company_id)

                coa_no = find_or_create_related_coa_with_gpt(
                    coa_list=all_coas,
                    expense_name=expense["name"],
                    context_type="purchase",  # Or "sales" depending on context
                    company_id=invoices.company_id,
                )

                detail_expenses.append(
                    {
                        "accountNo": coa_no,
                        "expenseName": expense["name"],
                        "expenseAmount": value_to_float_keep_sign(expense["amount"]),
                    }
                )

            discount = 0

            if clean_value_to_float(invoices.discount) < 0:
                discount = clean_value_to_float(invoices.discount) * -1
            else:
                discount = clean_value_to_float(invoices.discount)

            body = {
                "transDate": (
                    invoices.invoice_date.strftime("%d/%m/%Y")
                    if invoices.invoice_date
                    else None
                ),
                "vendorNo": vendor_no,
                "billNumber": invoices.invoice_number,
                "number": invoices.invoice_number,
                "currencyCode": invoices.currency,
                "detailItem": detail_items,
                "cashDiscount": discount,
                "detailExpense": detail_expenses,
            }

            post_url = f"{host}/accurate/api/purchase-invoice/save.do"
            response = requests.post(post_url, headers=headers, json=body)
            print("response insert pi:", response.json())
            print("response code:", response.status_code)

            results.append(
                {
                    "invoice_id": invoices.id,
                    "status_code": response.status_code,
                    "response": (
                        response.json()
                        if response.headers.get("Content-Type", "").startswith(
                            "application/json"
                        )
                        else response.text
                    ),
                }
            )

            return results

        except Exception as e:
            result = [
                {
                    "response": {
                        "s": False,
                        "d": str(e),
                    }
                }
            ]
            return result
            # raise e

    def insert_sales_invoice_to_accurate(self, invoice_ids: List[str], session):
        try:
            if not invoice_ids:
                result = [{"response": {"s": False, "d": "No invoice found"}}]
                return result

            invoices = self.get_log_sales_invoice_details_by_ids(invoice_ids, session)
            invoices = invoices[0]
            is_vat_flag = getattr(invoices, "is_vat", False)

            company = self.get_company_by_id(invoices.company_id)
            firm_name = company.company_name if company else ""
            firm_desc = company.company_desc if company else ""

            # Validate that we have items to process
            if not invoices.items or len(invoices.items) == 0:
                result = [{"response": {"s": False, "d": "No items found in invoice"}}]
                return result

            # validate that customer name is not empty
            customer_info = invoices.client_name
            customer_name = (
                customer_info.get("name")
                if isinstance(customer_info, dict)
                else customer_info
            )

            if not customer_name:
                result = [
                    {"response": {"s": False, "d": "Customer name is empty"}}
                ]
                return result

            # check and create customer in accurate
            customer_no = search_customer_in_accurate(customer_name, invoices.company_id)

            if not customer_no:
                customer_payload = (
                    customer_info
                    if isinstance(customer_info, dict)
                    else {"name": customer_name}
                )
                customer_no = create_customer_in_accurate(
                    customer_payload, invoices.invoice_date, invoices.company_id
                )
                if not customer_no:
                    result = [
                        {
                            "response": {
                                "s": False,
                                "d": "Error accurate: Insert customer into accurate failed",
                            }
                        }
                    ]
                    return result

            # Step 3: Process each item
            processed_items = []

            for item in invoices.items:
                print(f"Processing item: {item.get('item_name', '')}")
                item_name = item.get("item_name", "")

                # Search for existing item
                item_no = search_item_in_accurate(item_name, invoices.company_id)

                if not item_no:
                    # Item doesn't exist, create it with proper COA mapping
                    print(f"Item '{item_name}' not found, creating new item...")

                    item_no = create_item_in_accurate(
                        item, firm_name, firm_desc, use_ppn=is_vat_flag, company_id=invoices.company_id
                    )

                    if not item_no:
                        return (
                            jsonify({"error": f"Could not create item: {item_name}"}),
                            400,
                        )

                    print(f"✅ Created new item '{item_name}' with number: {item_no}")
                else:
                    print(
                        f"✅ Found existing item '{item_name}' with number: {item_no}"
                    )

                processed_items.append(
                    {
                        "itemNo": item_no,
                        "unitPrice": float(item["unit_item_price"]),
                        "quantity": item["item_qty"],
                    }
                )

            # Dapatkan token, session, dan host dari Accurate
            accurate_session, status_code = get_accurate_session_id(company_id=invoices.company_id)
            if status_code != 200:
                result = [
                    {
                        "response": {
                            "s": False,
                            "d": "Error accurate: can't get session from accurate",
                        }
                    }
                ]
                return result

            token = accurate_session.get("access_token")
            session_id = accurate_session.get("session")
            host = accurate_session.get("host")

            headers = {
                "Authorization": f"Bearer {token}",
                "X-Session-ID": session_id,
                "Content-Type": "application/json",
            }

            results = []

            detail_items = processed_items

            print("[BILL NUMBER]:", invoices.invoice_number)

            # detail expense
            EXCLUDED_TAXES = {
                "VAT",
                "Value Added Tax",
                "PPN",
                "Pajak Pertambahan Nilai",
            }

            detail_expenses = []

            # Combine tax and other_costs into unified list
            combined_expenses = []

            for expense in invoices.tax:
                if expense["tax_type"] not in EXCLUDED_TAXES:
                    combined_expenses.append(
                        {
                            "name": expense["tax_type"],
                            "amount": expense["tax_amount"],
                            "type": "tax",
                        }
                    )

            for expense in invoices.other_costs:
                combined_expenses.append(
                    {
                        "name": expense["other_cost_type"],
                        "amount": expense["other_cost_amount"],
                        "type": "other",
                    }
                )

            print("Line 437")

            # Loop through unified expenses
            for expense in combined_expenses:
                print("Line 441")

                # Fetch fresh COA list for each expense to ensure we have the latest data
                all_coas = get_all_expense_coas(invoices.company_id)

                coa_no = find_or_create_related_coa_with_gpt(
                    coa_list=all_coas,
                    expense_name=expense["name"],
                    context_type="purchase",  # Or "sales" depending on context
                    company_id=invoices.company_id,
                )

                detail_expenses.append(
                    {
                        "accountNo": coa_no,
                        "expenseName": expense["name"],
                        "expenseAmount": value_to_float_keep_sign(expense["amount"]),
                    }
                )

            discount = 0
            if clean_value_to_float(invoices.discount) < 0:
                discount = clean_value_to_float(invoices.discount) * -1
            else:
                discount = clean_value_to_float(invoices.discount)

            body = {
                "transDate": (
                    invoices.invoice_date.strftime("%d/%m/%Y")
                    if invoices.invoice_date
                    else None
                ),
                "customerNo": customer_no,
                "number": invoices.invoice_number,
                "currencyCode": invoices.currency,
                "detailItem": detail_items,
                "cashDiscount": discount,
                "detailExpense": detail_expenses,
            }

            post_url = f"{host}/accurate/api/sales-invoice/save.do"
            response = requests.post(post_url, headers=headers, json=body)

            results.append(
                {
                    "invoice_id": invoices.id,
                    "status_code": response.status_code,
                    "response": (
                        response.json()
                        if response.headers.get("Content-Type", "").startswith(
                            "application/json"
                        )
                        else response.text
                    ),
                }
            )

            return results

        except Exception as e:
            result = [
                {
                    "response": {
                        "s": False,
                        "d": str(e),
                    }
                }
            ]
            return result

    def update_log(self, status, log_id, doc_type):

        LogClass: BaseLog = self.doc_maps.get_log_model(doc_type)

        session = SessionLocal()

        try:
            log: BaseLog = session.query(LogClass).where(LogClass.id == log_id).first()

            if log.status.lower() != DocumentStatus.pending.lower():
                return 500, "Modifying already assessed document!"
                # raise Exception("Modifying already assessed document!")

            log.status = status

            if status.lower() == DocumentStatus.accepted.lower():
                # When accepted, create a transaction entry in the transaction table.
                if doc_type in {"PurchaseInvoice", "SalesInvoice"}:
                    TransactionClass = self.trans_gen.transaction_models[doc_type]
                    transaction: BaseTransaction = TransactionClass(
                        class_type=log.class_type,
                        payment=0,
                        payment_remaining=log.total_invoice,
                        currency=log.currency,
                        trans_desc="",
                        trans_date=log.invoice_date,
                        ref_number=log.invoice_number,
                        company_id=log.company_id,
                    )
                    session.add(transaction)

                # === Kirim ke Accurate ===
                if doc_type == "PurchaseInvoice":
                    result = self.insert_purchase_invoice_to_accurate([log_id], session)
                    print("[SYNC] Accurate PurchaseInvoice:", result)
                    if result[0].get("response").get("s"):
                        session.commit()
                        return 200, "success"
                    else:
                        return (
                            500,
                            "error accurate: " + str(result[0].get("response").get("d")),
                        )

                elif doc_type == "SalesInvoice":
                    result = self.insert_sales_invoice_to_accurate([log_id], session)
                    print("[SYNC] Accurate SalesInvoice:", result)

                    if result[0].get("response").get("s"):
                        session.commit()
                        return 200, "success"
                    else:
                        return (
                            500,
                            "error accurate: " + str(result[0].get("response").get("d")),
                        )

            session.commit()
            return 200, "success"
        except Exception as e:
            print("[ERROR]", e)
            session.rollback()
            return 500, "error: " + str(e)
        finally:
            session.close()

    def update_rejected_log_data(self, log_id: str, updated_data: dict, doc_type):
        session = SessionLocal()

        try:
            LogClass = self.doc_maps.get_log_model(doc_type)

            log_obj: BaseLog = session.query(LogClass).filter_by(id=log_id).first()

            if not log_obj:
                raise Exception("Log not found")

            if log_obj.status.lower() != "rejected":
                raise Exception("Only logs with 'rejected' status can be updated")

            # Update field pada log
            for field, value in updated_data.items():
                if hasattr(log_obj, field):
                    setattr(log_obj, field, value)

            # # Simpan ke tabel utama
            # skip = {"id", "created_at", "updated_at", "deleted_at", "status"}
            # doc_fields = {
            #     col.name for col in DocClass.__table__.columns if col.name not in skip
            # }
            # doc_values = {
            #     field: getattr(log_obj, field)
            #     for field in doc_fields
            #     if hasattr(log_obj, field)
            # }

            log_obj.status = "pending"

            session.commit()

            return {
                "status_code": "INV-000",
                "message": f"Successfully updated and accepted",
                "data": log_obj.to_dict(),
            }, 200

        except Exception as e:
            session.rollback()
            return {"status_code": "INV-999", "message": str(e)}, 400
        finally:
            session.close()

    def update_rejected_log_class(
        self, log_id: str, current_type: str, new_type: str
    ):
        """Move a rejected log entry to a different class table.

        If ``new_type`` has columns with the same name as ``current_type``
        they will be copied over. Missing columns will be left ``None``.
        The moved log will have its status set to ``pending``.
        """

        session = SessionLocal()

        try:
            CurrentModel = self.doc_maps.get_log_model(current_type)
            NewModel = self.doc_maps.get_log_model(new_type)

            log_obj: BaseLog = (
                session.query(CurrentModel).filter_by(id=log_id).first()
            )

            if not log_obj:
                raise Exception("Log not found")

            if log_obj.status.lower() != "rejected":
                raise Exception("Only logs with 'rejected' status can be updated")

            # Prepare dictionary for new log object
            new_log_data = {}
            for column in NewModel.__table__.columns:
                col_name = column.name
                if hasattr(log_obj, col_name):
                    new_log_data[col_name] = getattr(log_obj, col_name)
                else:
                    new_log_data[col_name] = None

            new_log_data["class_type"] = new_type
            new_log_data["status"] = "pending"

            # Delete old log and create new one
            session.delete(log_obj)
            new_log = NewModel(**new_log_data)
            session.add(new_log)

            session.commit()

            return {
                "status_code": "INV-000",
                "message": "Successfully updated document class",
                "data": new_log.to_dict(),
            }, 200

        except Exception as e:
            session.rollback()
            return {"status_code": "INV-999", "message": str(e)}, 400
        finally:
            session.close()

    def get_document_by_date_range(
        self,
        doctype: str,
        time_field: str,
        start_date: datetime = None,
        end_date: datetime = None,
        company_ids: list[int] | None = None,
    ):
        session = SessionLocal()
        try:
            DocClass: BaseTable = self.doc_maps.get_log_model(doctype)
            query = session.query(DocClass)
            timestamp = DocClass.getattr(time_field)

            if company_ids:
                query = query.filter(DocClass.company_id.in_(company_ids))

            if start_date is None and end_date is None:
                filter_query = query
            elif start_date is None:
                filter_query = query.filter(timestamp <= end_date)
            elif end_date is None:
                filter_query = query.filter(timestamp >= start_date)
            else:
                filter_query = query.filter(
                    timestamp >= start_date, timestamp <= end_date
                )

            return filter_query.order_by(timestamp.asc()).all()
        finally:
            session.close()

    def _handle_trans_group(
        self, ref_number: str, trans_group: list[BaseTransaction], session
    ):
        """
        Handles a transaction group, and invalidates previous ones when the first element (earliest)
        is earlier than the latest element of the corresponding ref_number

        `trans_group` is sorted ascendingly (meaning first element is the earliest in the sequence).

        """
        for trans in trans_group:
            trans.trans_date = trans.trans_date.replace(second=0, microsecond=0)

        # Check earliest in group timestamp
        earliest_group_timestamp = trans_group[0].trans_date
        trans_class = trans_group[0].class_type

        TransClass: type[BaseTransaction] = self.trans_gen.transaction_models[
            trans_class
        ]

        query = session.query(TransClass)
        query_res: list[BaseTransaction] = (
            query.filter(
                TransClass.ref_number == ref_number,
                TransClass.company_id == trans_group[0].company_id,
            )
            .order_by(TransClass.trans_date.asc())
            .all()
        )

        if len(query_res) == 0:
            raise Exception(
                "Error: Inserting transaction to an invoice that does not exist!"
            )

        latest_query = query_res[-1]

        # Get original invoice for reference
        DocClass = self.doc_maps.db_log_models[trans_class]
        doc_query = session.query(DocClass)
        doc_query_res: BaseTable = doc_query.filter(
            DocClass.invoice_number == trans.ref_number,
            DocClass.company_id == trans.company_id,
        ).first()

        prev_remaining = None

        print("Latest query", latest_query.trans_date)
        print("Earliest query", earliest_group_timestamp)

        if earliest_group_timestamp < doc_query_res.invoice_date:
            raise Exception(
                "InputError: Cannot have payment earlier than invoice issue date."
            )

        # Check timestamp, invalidate if query is later than the inserted data, if so sort everything
        if (
            latest_query.trans_date is None
            or latest_query.trans_date > earliest_group_timestamp
        ):

            # sort combined by date
            combined = query_res + trans_group
            sorted_combined = sorted(combined, key=lambda x: x.trans_date)

            for trans in sorted_combined:
                if prev_remaining is None:
                    prev_remaining = doc_query_res.total_invoice
                    continue

                prev_remaining = prev_remaining - trans.payment
                trans.payment_remaining = prev_remaining

            # Insert the entire trans_group, but remember to mask the date.
            session.add_all(trans_group)

        else:
            prev_remaining = latest_query.payment_remaining
            # Otherwise, just calculate based on previous ones.
            for trans in trans_group:
                prev_remaining = prev_remaining - trans.payment
                trans.payment_remaining = prev_remaining
                session.add(trans)

        # Validate based on status
        if prev_remaining >= PAYMENT_THRESHOLD:
            doc_query_res.payment_status = InvoicePaymentStatus.NOT_PAID
        elif abs(prev_remaining) < PAYMENT_THRESHOLD:
            doc_query_res.payment_status = InvoicePaymentStatus.PAID
        else:
            doc_query_res.payment_status = InvoicePaymentStatus.OVERPAID

    def process_transaction(self, invoice_transactions: dict, other_trans=None):

        # Search database for previous transaction
        session = SessionLocal()

        try:
            print(invoice_transactions)
            for ref_num, transactions in invoice_transactions.items():
                self._handle_trans_group(ref_num, transactions, session)

                if other_trans is not None:
                    session.add_all(other_trans)

            session.commit()

        except Exception as e:
            session.rollback()
            raise Exception("Failed to process transactions") from e
        finally:
            session.close()


class DocumentExportService:

    def __init__(self, doc_map: DocModels, db: DocumentDB):
        self.doc_map = doc_map
        self.db = db

    # def get_invoices_by_date_range(self, start_date: datetime, end_date: datetime):
    #     return self.db.get_document_by_date_range(
    #         doctype="Invoice",
    #         time_field="invoice_date",
    #         start_date=start_date,
    #         end_date=end_date,
    #     )

    # def get_all_invoices(self):
    #     return self.db.get_document_by_date_range(
    #         doctype="Invoice", time_field="invoice_date"
    #     )

    # def get_payments_by_date_range(self, start_date: datetime, end_date: datetime):
    #     return self.db.get_document_by_date_range(
    #         doctype="Payment",
    #         time_fields="payment_date",
    #         start_date=start_date,
    #         end_date=end_date,
    #     )

    # def get_all_payments(self):
    #     return self.db.get_document_by_date_range(
    #         doctype="Payment", time_fields="payment_date"
    #     )

    # def get_purchase_orders_by_date_range(
    #     self, start_date: datetime, end_date: datetime
    # ):
    #     return self.db.get_document_by_date_range(
    #         doctype="Payment",
    #         time_fields="order_date",
    #         start_date=start_date,
    #         end_date=end_date,
    #     )

    # def get_all_purchase_orders(self):
    #     return self.db.get_document_by_date_range(
    #         doctype="Payment", time_fields="order_date"
    #     )

    def get_sales_invoices_by_date_range(
        self,
        start_date: datetime,
        end_date: datetime,
        company_ids: list[int] | None = None,
        time_field: str = "invoice_date",
    ) -> List:
        session = SessionLocal()

        try:
            SalesInvoice = self.doc_map.db_log_models["SalesInvoice"]
            query = session.query(SalesInvoice)
            if company_ids:
                query = query.filter(SalesInvoice.company_id.in_(company_ids))

            field = getattr(SalesInvoice, time_field)

            return (
                query.filter(field >= start_date, field <= end_date)
                .order_by(field.asc())
                .all()
            )
        finally:
            session.close()

    def get_all_sales_invoices(
        self,
        company_ids: list[int] | None = None,
        time_field: str = "invoice_date",
    ) -> List:
        session = SessionLocal()
        try:
            SalesInvoice = self.doc_map.db_log_models["SalesInvoice"]
            query = session.query(SalesInvoice)
            if company_ids:
                query = query.filter(SalesInvoice.company_id.in_(company_ids))
            field = getattr(SalesInvoice, time_field)
            return query.order_by(field.asc()).all()
        finally:
            session.close()

    def get_purchase_invoices_by_date_range(
        self,
        start_date: datetime,
        end_date: datetime,
        company_ids: list[int] | None = None,
        time_field: str = "invoice_date",
    ) -> List:
        session = SessionLocal()
        try:
            PurchaseInvoice = self.doc_map.db_log_models["PurchaseInvoice"]
            query = session.query(PurchaseInvoice)
            if company_ids:
                query = query.filter(PurchaseInvoice.company_id.in_(company_ids))

            field = getattr(PurchaseInvoice, time_field)

            return (
                query.filter(field >= start_date, field <= end_date)
                .order_by(field.asc())
                .all()
            )
        finally:
            session.close()

    def get_all_purchase_invoices(
        self,
        company_ids: list[int] | None = None,
        time_field: str = "invoice_date",
    ) -> List:
        session = SessionLocal()
        try:
            PurchaseInvoice = self.doc_map.db_log_models["PurchaseInvoice"]
            query = session.query(PurchaseInvoice)
            if company_ids:
                query = query.filter(PurchaseInvoice.company_id.in_(company_ids))
            field = getattr(PurchaseInvoice, time_field)
            return query.order_by(field.asc()).all()
        finally:
            session.close()

    def get_bank_transactions_by_date_range(
        self,
        start_date: datetime,
        end_date: datetime,
        company_ids: list[int] | None = None,
        time_field: str = "transaction_date",
    ) -> List[dict]:
        session = SessionLocal()
        try:
            BankStatement = self.doc_map.db_log_models["BankStatement"]

            query = session.query(BankStatement)
            if company_ids:
                query = query.filter(BankStatement.company_id.in_(company_ids))

            result = []

            if time_field == "created_at":
                banks = (
                    query.filter(
                        BankStatement.created_at >= start_date,
                        BankStatement.created_at <= end_date,
                    )
                    .order_by(BankStatement.created_at.asc())
                    .all()
                )
                for bank in banks:
                    for txn in bank.transactions or []:
                        txn_date = datetime.fromisoformat(txn.get("date"))
                        result.append(
                            {
                                "Account Holder": bank.account_holder,
                                "Account Number": bank.account_number,
                                "Account Type": bank.account_type,
                                "Transaction Date": txn_date,
                                "Description": txn.get("description"),
                                "Debit": txn.get("debit"),
                                "Credit": txn.get("credit"),
                                "Balance": txn.get("balance"),
                                "Currency": bank.currency,
                                "Cloud URL": bank.cloud_url,
                            }
                        )
                return sorted(result, key=lambda x: x["Transaction Date"])

            # Default: filter by transaction date within JSON
            banks = query.all()
            for bank in banks:
                for txn in bank.transactions or []:
                    try:
                        txn_date = datetime.fromisoformat(txn["date"])
                    except Exception:
                        continue

                    if start_date <= txn_date <= end_date:
                        result.append(
                            {
                                "Account Holder": bank.account_holder,
                                "Account Number": bank.account_number,
                                "Account Type": bank.account_type,
                                "Transaction Date": txn_date,
                                "Description": txn.get("description"),
                                "Debit": txn.get("debit"),
                                "Credit": txn.get("credit"),
                                "Balance": txn.get("balance"),
                                "Currency": bank.currency,
                                "Cloud URL": bank.cloud_url,
                            }
                        )

            return sorted(result, key=lambda x: x["Transaction Date"])
        finally:
            session.close()

    def get_all_bank_transactions(
        self, company_ids: list[int] | None = None
    ) -> List[dict]:
        session = SessionLocal()
        try:
            BankStatement = self.doc_map.db_log_models["BankStatement"]
            query = session.query(BankStatement)
            if company_ids:
                query = query.filter(BankStatement.company_id.in_(company_ids))
            banks = query.all()
            result = []
            for bank in banks:
                for txn in bank.transactions or []:
                    txn_date = datetime.fromisoformat(txn["date"])
                    result.append(
                        {
                            "Account Holder": bank.account_holder,
                            "Account Number": bank.account_number,
                            "Account Type": bank.account_type,
                            "Transaction Date": txn_date,
                            "Description": txn.get("description"),
                            "Debit": txn.get("debit"),
                            "Credit": txn.get("credit"),
                            "Balance": txn.get("balance"),
                            "Currency": bank.currency,
                            "Cloud URL": bank.cloud_url,
                        }
                    )
            return sorted(result, key=lambda x: x["Transaction Date"])
        finally:
            session.close()


class DashboardService:

    def __init__(self, doc_map: DocModels, db: DocumentDB):
        self.doc_map = doc_map
        self.db = db

    def get_dashboard_data(self, limit=5, company_ids: list[int] | None = None):
        # Create a new session instance for each dashboard query
        session = SessionLocal()

        try:
            result = {
                "total_all": 0,
                "total_pending": 0,
                "total_accepted": 0,
                "total_rejected": 0,
                "by_type": {},
                "latest_updates": [],
            }

            combined = []

            for doc_type, model in self.doc_map.db_log_models.items():
                # --- Summary per type ---
                query = session.query(
                    func.count().label("total"),
                    func.sum(
                        case((model.status == DocumentStatus.pending.value, 1), else_=0)
                    ).label("pending"),
                    func.sum(
                        case(
                            (model.status == DocumentStatus.accepted.value, 1), else_=0
                        )
                    ).label("accepted"),
                    func.sum(
                        case(
                            (model.status == DocumentStatus.rejected.value, 1), else_=0
                        )
                    ).label("rejected"),
                )
                if company_ids:
                    query = query.filter(model.company_id.in_(company_ids))
                counts = query.first()

                result["by_type"][doc_type] = {
                    "total": counts.total or 0,
                    "pending": int(counts.pending or 0),
                    "accepted": int(counts.accepted or 0),
                    "rejected": int(counts.rejected or 0),
                }

                result["total_all"] += counts.total or 0
                result["total_pending"] += int(counts.pending or 0)
                result["total_accepted"] += int(counts.accepted or 0)
                result["total_rejected"] += int(counts.rejected or 0)

                # --- Latest updates per type ---
                logs_query = session.query(model)
                if company_ids:
                    logs_query = logs_query.filter(model.company_id.in_(company_ids))
                logs = logs_query.order_by(model.updated_at.desc()).limit(limit).all()

                for log in logs:
                    log_data = log.to_dict()
                    log_data["document_type"] = doc_type
                    # Set default if updated_at is None
                    log_data["updated_at"] = log_data.get("updated_at") or datetime.min
                    combined.append(log_data)

            # --- Overall top latest updates ---
            result["five_latest_updates"] = sorted(
                combined,
                key=lambda x: x["updated_at"],
                reverse=True,
            )[:limit]

            return result

        finally:
            session.close()
