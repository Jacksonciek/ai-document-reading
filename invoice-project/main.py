# type: ignore

import argparse
import base64
import os
import sys
from datetime import datetime
from io import BytesIO
from threading import Thread
from zipfile import ZipFile

import jwt
import numpy as np
import pandas as pd
import requests
from dotenv import load_dotenv
from flask import Blueprint, Flask, jsonify, redirect, request, send_file
from flask_cors import CORS
from flask_migrate import Migrate
from sqlalchemy import asc, desc

from auth import (
    JWT_ALG,
    JWT_SECRET,
    _build_menu_tree,
    authenticate,
    create_app_superadmin,
    create_database_with_superadmin,
    create_role,
    create_user,
    filter_company_ids_for_user,
    generate_default_permissions,
    get_roles,
    get_user_company_ids,
    get_user_permissions,
    get_users,
    has_company_access,
    is_app_superadmin,
    is_db_superadmin,
    reset_user_password,
    token_required,
    update_role_and_companies,
    update_role_permissions,
)
from model_constructor import BaseLog, BaseTable, DocModels, TransactionModels
from models.auth_models import User
from models.token_model import BackgroundTask, Company, UploadHistory
from utils.accurate_utils import (
    fetch_coa_bank_list,
    fetch_coa_other_deposit,
    fetch_coa_other_payment,
    get_accurate_coa_list,
    get_accurate_session_id,
    process_other_deposit,
    process_other_payment,
    process_purchase_payment,
    process_sales_receipt,
    select_coa_bank_number,
    select_coa_by_description,
)
from utils.util import parse_company_names

load_dotenv()

# --------------------------------------------------------------
# CLI argument parsing
# --------------------------------------------------------------
parser = argparse.ArgumentParser(description="Invoice service")
parser.add_argument(
    "command",
    nargs="?",
    default="run",
    choices=["run", "migrate", "create-app-superadmin", "seed-permissions"],
    help=(
        "run: start server, migrate: run alembic migrations, "
        "create-app-superadmin: bootstrap application superadmin, "
        "seed-permissions: insert default permissions"
    ),
)
args, _ = parser.parse_known_args()
RUN_MIGRATION = args.command == "migrate"

from database import (
    DashboardService,
    DocumentDB,
    DocumentExportService,
    DocumentStatus,
    DocumentType,
)
from extensions import session_local
from journal_agent import JournalAgent, TransactionAgent
from utils.cloudinary_utils import export_to_excel_and_upload

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 100 * 1024 * 1024  # max upload file 100 mb
CORS(app)


@app.before_request
def _auth_hook():
    if request.method == "OPTIONS":
        return None  # skip auth for preflight

    if request.path.startswith("/api") and request.path not in [
        "/api",
        "/api/callback",
        "/api/auth/login",
    ]:
        token = request.headers.get("Authorization")
        if not token:
            return jsonify({"status_code": "INV-999", "message": "Missing token"}), 401
        try:
            if token.lower().startswith("bearer "):
                token = token[7:]
            payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
            request.user_id = payload["user_id"]
            request.database_id = payload["database_id"]
        except Exception:
            return jsonify({"status_code": "INV-999", "message": "Invalid token"}), 401


# Dynamic Object Generator
doc_map = DocModels()
trans_map = TransactionModels()
print(doc_map.pydantic_models)
# Inisialisasi database handler dan agent
doc_db = DocumentDB(doc_map, trans_map, run_migration=RUN_MIGRATION)
journal_agent = JournalAgent(doc_map, doc_db)
export_service = DocumentExportService(doc_map, doc_db)
dashboard = DashboardService(doc_map, doc_db)
transaction_agent = TransactionAgent(trans_map, doc_db)

# ACCURATE ONLINE
ACCURATE_EMAIL = os.getenv("ACCURATE_EMAIL")
ACCURATE_PASS = os.getenv("ACCURATE_PASS")
CLIENT_ID = os.getenv("ACCURATE_CLIENT_ID")
CLIENT_SECRET = os.getenv("ACCURATE_CLIENT_SECRET")
REDIRECT_URI = os.getenv("ACCURATE_REDIRECT_URI")
ACCURATE_SCOPE = os.getenv("ACCURATE_SCOPE")
ACCURATE_CODE_AUTH = os.getenv("ACCURATE_CODE_AUTH")


def _handle_zipfile(zipfile):
    """
    Returns a list of tuples with the format
    [<filename>, <filestream>]
    """
    extracted_files = []

    zipbytes = BytesIO(zipfile.read())
    with ZipFile(zipbytes) as z_file:
        for zipinfo in z_file.infolist():
            if zipinfo.is_dir():
                continue
            file_data = z_file.read(zipinfo.filename)
            stream = BytesIO(file_data)
            stream.seek(0)
            filename = zipinfo.filename

            extracted_files.append((filename, stream))

    return extracted_files


def _process_zip_background(task_id, zip_storage, company_name, company_id):
    files = _handle_zipfile(zip_storage)
    _process_files_background(task_id, files, company_name, company_id)


def _process_files_background(task_id, files, company_name, company_id):
    session = session_local()
    try:
        task = session.query(BackgroundTask).get(task_id)
        task.total_files = len(files)
        task.processed_files = 0
        task.progress = 0.0
        session.commit()
    finally:
        session.close()

    for filename, filestream in files:
        file_ext = os.path.splitext(filename)[1].lstrip(".")
        try:
            documents_log = journal_agent.parse_documents(
                filestream, file_ext, company_name, company_id
            )
        except Exception as e:
            session = session_local()
            history = UploadHistory(
                task_id=task_id,
                company_id=company_id,
                filename=filename,
                status="failed",
                error_message=str(e),
            )
            session.add(history)
            task = session.query(BackgroundTask).get(task_id)
            task.processed_files += 1
            if task.total_files:
                task.progress = round(
                    (task.processed_files / task.total_files) * 100, 2
                )
            if task.processed_files == task.total_files:
                task.status = "completed"
            session.commit()
            session.close()
            continue

        session = session_local()
        task = session.query(BackgroundTask).get(task_id)
        if len(documents_log) > 1:
            task.total_files += len(documents_log) - 1
        session.commit()
        session.close()

        for idx, document_log in enumerate(documents_log, start=1):
            stored = doc_db.store_log(document_log)
            status = "success" if stored else "failed"
            error_message = (
                f"Duplicate invoice number: {document_log.invoice_number}"
                if not stored
                else None
            )
            session = session_local()
            history = UploadHistory(
                task_id=task_id,
                company_id=company_id,
                filename=f"{filename}#{idx}",
                document_class=document_log.class_type,
                status=status,
                error_message=error_message,
            )
            session.add(history)
            task = session.query(BackgroundTask).get(task_id)
            task.processed_files += 1
            if task.total_files:
                task.progress = round(
                    (task.processed_files / task.total_files) * 100, 2
                )
            if task.processed_files == task.total_files:
                task.status = "completed"
            session.commit()
            session.close()


def _process_transactions_background(task_id, files, company_name, company_id):
    """Process transaction excel files in background"""
    session = session_local()
    try:
        df_list = []
        total_rows = 0
        for _, stream in files:
            df = pd.read_excel(stream)
            df = df.dropna(how="all")
            total_rows += len(df)
            rename_map = {}
            for col in df.columns:
                l = col.lower()
                if l == "date":
                    rename_map[col] = "trans_date"
                elif l == "description":
                    rename_map[col] = "description"
                elif l == "debit":
                    rename_map[col] = "debit_amt"
                elif l == "credit":
                    rename_map[col] = "credit_amt"
            df = df.rename(columns=rename_map)
            df.columns = df.columns.str.lower()
            df_list.append(df)

        task = session.query(BackgroundTask).get(task_id)
        task.total_files = total_rows
        task.processed_files = 0
        task.progress = 0.0
        session.commit()
    finally:
        session.close()

    if not df_list:
        return

    all_df = pd.concat(df_list, ignore_index=True)
    all_df.sort_values(by=["trans_date"], ascending=True, inplace=True)

    invoice_transactions = {}
    other_transactions = []

    for idx, (
        _,
        trans_date,
        description,
        credit_amt,
        debit_amt,
    ) in enumerate(all_df.itertuples(True, None), start=1):
        try:
            credit_amt = float(credit_amt)
            debit_amt = float(debit_amt)

            if np.isnan(credit_amt) and np.isnan(debit_amt):
                raise ValueError("Both credit and debit are NaN")

            if not np.isnan(credit_amt) and not np.isnan(debit_amt):
                raise ValueError("Both credit and debit have values")

            if not np.isnan(credit_amt) and np.isnan(debit_amt):
                pay_type = "credit"
                pay_amt = credit_amt
            else:
                pay_type = "debit"
                pay_amt = debit_amt

            transaction = transaction_agent.process_description(
                description, pay_type, company_name=company_name
            )
            transaction.trans_date = trans_date
            transaction.payment = pay_amt
            transaction.company_id = company_id

            list_COA_bank = fetch_coa_bank_list(company_id)
            coa_bank_number = select_coa_bank_number(
                files[0][0] if files else "",
                transaction.class_type,
                list_COA_bank,
            )

            if transaction.class_type == "PurchaseInvoice":
                process_purchase_payment(
                    transaction.ref_number, coa_bank_number, company_id
                )
            elif transaction.class_type == "SalesInvoice":
                process_sales_receipt(
                    transaction.ref_number, coa_bank_number, company_id
                )
            elif transaction.class_type == "OtherDeposit":
                list_coa_other_deposit = fetch_coa_other_deposit(company_id)
                selected = select_coa_by_description(
                    transaction.trans_desc, list_coa_other_deposit
                )
                process_other_deposit(
                    transaction.payment,
                    transaction.trans_desc,
                    coa_bank_number,
                    selected,
                    company_id,
                )
            else:
                list_coa_other_payment = fetch_coa_other_payment(company_id)
                selected = select_coa_by_description(
                    transaction.trans_desc, list_coa_other_payment
                )
                process_other_payment(
                    transaction.payment,
                    transaction.trans_desc,
                    coa_bank_number,
                    selected,
                    company_id,
                )

            if transaction.class_type in {"PurchaseInvoice", "SalesInvoice"}:
                ref_num = transaction.ref_number
                invoice_transactions.setdefault(ref_num, []).append(transaction)
            else:
                other_transactions.append(transaction)

            status = "success"
            error_message = None
        except Exception as e:
            status = "failed"
            error_message = str(e)

        temp_transaction_class = ""
        if transaction.class_type == "PurchaseInvoice":
            temp_transaction_class = "Purchase Payment"
        elif transaction.class_type == "SalesInvoice":
            temp_transaction_class = "Sales Receipt"
        elif transaction.class_type == "OtherDeposit":
            temp_transaction_class = "Other Deposit"
        elif transaction.class_type == "OtherPayment":
            temp_transaction_class = "Other Payment"
        session = session_local()
        history = UploadHistory(
            task_id=task_id,
            company_id=company_id,
            filename=f"{files[0][0]}#{idx}",
            document_class=temp_transaction_class,
            status=status,
            error_message=error_message,
        )
        session.add(history)
        task = session.query(BackgroundTask).get(task_id)
        task.processed_files += 1
        if task.total_files:
            task.progress = round((task.processed_files / task.total_files) * 100, 2)
        if task.processed_files == task.total_files:
            task.status = "completed"
        session.commit()
        session.close()

    if invoice_transactions:
        try:
            doc_db.process_transaction(invoice_transactions, other_transactions)
        except Exception:
            pass


def _get_company_ids(req) -> list[int]:
    """Return company IDs from ``company_name`` params filtered by access."""
    raw_values = req.args.getlist("company_name")
    if not raw_values:
        single = req.args.get("company_name")
        if single:
            raw_values = [single]

    company_names = parse_company_names(raw_values)
    ids: list[int] = []
    for cname in company_names:
        comp = doc_db.get_company_by_name(cname, req.database_id)
        if comp:
            ids.append(comp.id)

    if not ids:
        ids = get_user_company_ids(req.user_id)
    else:
        ids = filter_company_ids_for_user(req.user_id, ids)

    return ids


def get_paginated_data(model, allowed_sort_fields, request):
    session = session_local()
    try:
        sort_by = request.args.get("sort_by", "created_at")
        order = request.args.get("sort_order", "desc")
        limit = int(request.args.get("limit", 10))
        offset = int(request.args.get("offset", 0))
        status_filter = request.args.get("status")
        company_ids = _get_company_ids(request)

        if sort_by not in allowed_sort_fields:
            return (
                jsonify(
                    {
                        "status_code": "INV-999",
                        "message": f"Invalid sort_by field: {sort_by}",
                    }
                ),
                400,
            )

        print(model)
        query = session.query(model)

        if company_ids and hasattr(model, "company_id"):
            query = query.filter(model.company_id.in_(company_ids))

        # Filter by status if provided
        if status_filter:
            if hasattr(model, "status"):
                query = query.filter(model.status == status_filter)
            else:
                return (
                    jsonify(
                        {
                            "status_code": "INV-998",
                            "message": f"Model '{model.__tablename__}' has no 'status' column.",
                        }
                    ),
                    400,
                )

        total_count = query.count()

        sort_column = getattr(model, sort_by)
        query = query.order_by(
            desc(sort_column) if order == "desc" else asc(sort_column)
        )

        data = query.offset(offset).limit(limit).all()

        return (
            jsonify(
                {
                    "status_code": "INV-000",
                    "message": f"Successfully fetched {model.__tablename__}",
                    "total_count": total_count,
                    "data": [d.to_dict() for d in data],
                }
            ),
            200,
        )
    except Exception as e:
        return jsonify({"status_code": "INV-999", "message": str(e)}), 500


@app.route("/api")
def index():
    # Langkah awal: Arahkan user ke halaman login Accurate
    url = (
        f"https://account.accurate.id/oauth/authorize?"
        f"client_id={CLIENT_ID}&response_type=code&redirect_uri={REDIRECT_URI}&scope={ACCURATE_SCOPE}"
    )
    return redirect(url)


@app.route("/api/callback")
def callback():
    code = request.args.get("code")
    print("code:", code)

    token_url = "https://account.accurate.id/oauth/token"
    credentials = f"{CLIENT_ID}:{CLIENT_SECRET}"
    b64_credentials = base64.b64encode(credentials.encode()).decode()

    headers = {
        "Authorization": f"Basic {b64_credentials}",
        "Content-Type": "application/x-www-form-urlencoded",
    }

    data = {
        "grant_type": "authorization_code",
        "redirect_uri": REDIRECT_URI,
        "code": code,
    }

    # Kirim permintaan token
    response = requests.post(token_url, data=data, headers=headers)
    result = response.json()
    result["code"] = code

    try:
        return jsonify(result)
    except Exception:
        return (
            f"""
        Gagal decode JSON dari Accurate.<br>
        Status Code: {response.status_code}<br>
        Response Text:<br><pre>{response.text}</pre>
        """,
            500,
        )


@app.route("/api/test/accurate")
def test_accurate():
    COA_TABLE = get_accurate_coa_list()
    return (
        jsonify(
            {
                "status_code": "INV-000",
                "message": "Successfully fetched COA list",
                "data": COA_TABLE,
            }
        ),
        200,
    )


@app.route("/api/upload", methods=["POST"])
def upload_file():
    """
    Upload a document to be processed

    Body:
        * `file` (file): PDF or image file to be analzyed
    """
    try:
        files = request.files.getlist("file")
        company_name = request.form.get("company_name")
        company = None
        if company_name:
            company = doc_db.get_company_by_name(company_name, request.database_id)
        if not company:
            return (
                jsonify({"status_code": "INV-999", "message": "Invalid company"}),
                400,
            )
        if company.database_id != request.database_id or not has_company_access(
            request.user_id, company.id
        ):
            return (
                jsonify({"status_code": "INV-999", "message": "Forbidden"}),
                403,
            )
        company_id = company.id
        company_name = company.company_name
        document_responses = []

        files_to_process = []
        print("Company name:", company_name)
        for file in files:
            filename = os.path.splitext(file.filename)[0]
            file_ext = os.path.splitext(file.filename)[1].lstrip(".")

            if file_ext.lower() == "zip":
                session = session_local()
                task = BackgroundTask(
                    task_type="zip_upload",
                    file_name=file.filename,
                    company_id=company_id,
                )
                session.add(task)
                session.commit()
                session.refresh(task)
                session.close()

                zip_bytes = BytesIO(file.read())
                thread = Thread(
                    target=_process_zip_background,
                    args=(task.id, zip_bytes, company_name, company_id),
                )
                thread.start()
                document_responses.append({"task_id": task.id})
            else:
                stream = BytesIO(file.read())
                stream.seek(0)
                files_to_process.append((file.filename, stream))

        if files_to_process:
            file_names = ",".join([name for name, _ in files_to_process])
            session = session_local()
            task = BackgroundTask(
                task_type="file_upload",
                company_id=company_id,
                file_name=file_names,
                total_files=len(files_to_process),
                processed_files=0,
                progress=0.0,
            )
            session.add(task)
            session.commit()
            session.refresh(task)
            session.close()

            thread = Thread(
                target=_process_files_background,
                args=(task.id, files_to_process, company_name, company_id),
            )
            thread.start()
            document_responses.append({"task_id": task.id})

        return {
            "status_code": "INV-000",
            "message": "Upload in progress",
            "documents": document_responses,
        }, 202

    except Exception as e:
        return jsonify({"status_code": "INV-999", "message": str(e)}), 500


@app.route("/api/upload/tasks", methods=["GET"])
def list_background_tasks():
    """Return paginated list of background tasks with their progress logs."""
    allowed_fields = [c.name for c in BackgroundTask.__table__.columns]
    session = session_local()
    try:
        sort_by = request.args.get("sort_by", "created_at")
        order = request.args.get("sort_order", "desc")
        limit = int(request.args.get("limit", 10))
        offset = int(request.args.get("offset", 0))
        status_filter = request.args.get("status")
        company_ids = _get_company_ids(request)

        if sort_by not in allowed_fields:
            return (
                jsonify(
                    {
                        "status_code": "INV-999",
                        "message": f"Invalid sort_by field: {sort_by}",
                    }
                ),
                400,
            )

        query = session.query(BackgroundTask)
        if company_ids:
            query = query.filter(BackgroundTask.company_id.in_(company_ids))

        if status_filter:
            query = query.filter(BackgroundTask.status == status_filter)

        total_count = query.count()

        sort_column = getattr(BackgroundTask, sort_by)
        query = query.order_by(
            desc(sort_column) if order == "desc" else asc(sort_column)
        )

        tasks = query.offset(offset).limit(limit).all()

        data = []
        for task in tasks:
            logs_query = session.query(UploadHistory).filter_by(task_id=task.id)
            if company_ids:
                logs_query = logs_query.filter(
                    UploadHistory.company_id.in_(company_ids)
                )
            logs = logs_query.all()
            data.append(
                {"task": task.to_dict(), "documents": [l.to_dict() for l in logs]}
            )

        return (
            jsonify(
                {
                    "status_code": "INV-000",
                    "message": "Successfully fetched background tasks",
                    "total_count": total_count,
                    "data": data,
                }
            ),
            200,
        )
    except Exception as e:
        return jsonify({"status_code": "INV-999", "message": str(e)}), 500


# # ===================TESTING UPLOAD============================
# @app.route("/api/upload", methods=["POST"])
# def upload_file():
#     """
#     Upload a document to be processed (processed 10x for consistency testing)

#     Body:
#         * `file` (file): PDF or image file to be analyzed
#         * `company_name` (str): Required
#     """
#     try:
#         files = request.files.getlist("file")
#         company_name = request.form.get("company_name")
#         document_responses = []
#         classification_results = []  # Menyimpan hasil class_type

#         if not company_name:
#             return (
#                 jsonify(
#                     {
#                         "status_code": "INV-999",
#                         "message": "Company name is required",
#                     }
#                 ),
#                 400,
#             )

#         print("Company name:", company_name)

#         for file in files:
#             filename = os.path.splitext(file.filename)[0]
#             file_ext = os.path.splitext(file.filename)[1].lstrip(".")
#             print(f"Processing file: {filename}.{file_ext}")

#             filestreams = []

#             if file_ext.lower() == "zip":
#                 filestreams = _handle_zipfile(file)
#             else:
#                 filestreams = [(f"{filename}.{file_ext}", file.stream)]

#             for filename, filestream in filestreams:
#                 file_ext = os.path.splitext(filename)[1].lstrip(".")
#                 print(f"[Testing File]: {filename}")

#                 for i in range(20):
#                     # Reset stream position untuk setiap iterasi
#                     filestream.seek(0)

#                     documents_log: list[BaseTable] = journal_agent.parse_documents(
#                         filestream, file_ext, company_name
#                     )
#                     print(f"[Iter {i+1}] Extracted Docs:", documents_log)

#                     for document_log in documents_log:
#                         doc_dict = document_log.to_dict()
#                         class_type = doc_dict.get("class_type", "UNKNOWN")
#                         classification_results.append(class_type)

#                         # Simpan hanya sekali ke database (opsional)
#                         if i == 0:
#                             doc_db.store_log(document_log)
#                             document_responses.append(doc_dict)

#         print("=== Classification Results Across 10 Iterations ===")
#         print(classification_results)

#         return (
#             jsonify(
#                 {
#                     "status_code": "INV-000",
#                     "message": "Successfully extracted and stored document(s)",
#                     "documents": document_responses,
#                     "class_type_results": classification_results,
#                 }
#             ),
#             200,
#         )

#     except Exception as e:
#         return jsonify({"status_code": "INV-999", "message": str(e)}), 500


@app.route("/api/<doctype>/journal", methods=["GET"])
def get_document_by_date_range(doctype):
    """
    Get invoices filtered by invoice_date (issue date) between start_date and end_date.

    Arguments:
    - doctype: document type to be queried, list can be seen in base_models.yaml.

    Query Parameters:
    - `time_field` (str): time field to sort by
    - `start_date` (str): Start date in format 'YYYY-MM-DD'
    - `end_date` (str): End date in format 'YYYY-MM-DD'
    """

    if doctype not in doc_map.pydantic_models.keys():
        return (
            jsonify(
                {
                    "status_code": "INV-999",
                    "message": f"Invalid document type\n Must be one of {doc_map.pydantic_models.keys()} ",
                }
            ),
            400,
        )

    try:
        start_date_str = request.args.get("start_date")
        end_date_str = request.args.get("end_date")
        time_field_str = request.args.get("time_field")
        company_ids = _get_company_ids(request)

        if not start_date_str and not end_date_str:
            return (
                jsonify(
                    {
                        "status_code": "INV-998",
                        "message": "start_date and end_date are required in 'YYYY-MM-DD' format",
                    }
                ),
                400,
            )

        try:
            start_date = datetime.strptime(start_date_str, "%Y-%m-%d") or None
            end_date = datetime.strptime(end_date_str, "%Y-%m-%d") or None
        except:
            return (
                jsonify(
                    {
                        "status_code": "INV-998",
                        "message": "start_date and end_date are required in 'YYYY-MM-DD' format",
                    }
                ),
                400,
            )

        documents = doc_db.get_document_by_date_range(
            doctype,
            time_field_str,
            start_date,
            end_date,
            company_ids=company_ids or None,
        )

        return (
            jsonify(
                {
                    "status_code": "INV-000",
                    "message": "Successfully fetched filtered invoices",
                    "data": [document.to_dict() for document in documents],
                }
            ),
            200,
        )

    except Exception as e:
        return jsonify({"status_code": "INV-999", "message": str(e)}), 500


@app.route("/api/export/sales_invoices", methods=["GET"])
def export_sales_invoices():
    try:
        start_date = request.args.get("start_date")
        end_date = request.args.get("end_date")
        time_field = request.args.get("time_field", "invoice_date")
        company_ids = _get_company_ids(request)

        if start_date and end_date:
            start = datetime.fromisoformat(start_date)
            end = datetime.fromisoformat(end_date)
            invoices = export_service.get_sales_invoices_by_date_range(
                start,
                end,
                company_ids=company_ids or None,
                time_field=time_field,
            )
        else:
            invoices = export_service.get_all_sales_invoices(
                company_ids=company_ids or None,
                time_field=time_field,
            )

        rows = []

        for inv in invoices:
            # Siapkan teks pajak (gabungan dari semua pajak)
            tax_lines = []
            for tax in inv.tax or []:
                tax_lines.append(
                    f"Tax Type: {tax.get('tax_type')}\n"
                    f"Tax Amount: {inv.currency} {tax.get('tax_amount')}\n"
                )
            tax_text = "\n".join(tax_lines).strip()

            # Siapkan teks pajak (gabungan dari semua pajak)
            other_cost_lines = []
            for other_cost in inv.other_costs or []:
                other_cost_lines.append(
                    f"Other Cost Type: {other_cost.get('other_cost_type')}\n"
                    f"Other Cost Amount: {inv.currency} {other_cost.get('other_cost_amount')}\n"
                )
            other_cost_text = "\n".join(other_cost_lines).strip()

            base_info = {
                "Invoice Number": inv.invoice_number,
                "Client Name": (
                    inv.client_name.get("name")
                    if isinstance(inv.client_name, dict)
                    else inv.client_name
                ),
                "Invoice Date": inv.invoice_date,
                "Due Date": inv.due_date,
                "Currency": inv.currency,
                "Total Invoice": inv.total_invoice,
                "Taxes": tax_text,
                "Other Costs": other_cost_text,
                "Discount": inv.discount,
                "Status": inv.status,
                "Cloud URL": inv.cloud_url,
            }

            items = inv.items or []
            if not items:
                # Jika tidak ada item, tetap tambahkan 1 row kosong
                row = base_info.copy()
                row.update(
                    {
                        "Item Name": "",
                        "Quantity": "",
                        "Unit": "",
                        "Unit Price": "",
                        "Description": "",
                    }
                )
                rows.append(row)
            else:
                for item in items:
                    row = base_info.copy()
                    row.update(
                        {
                            "Item Name": item.get("item_name", ""),
                            "Quantity": item.get("item_qty", ""),
                            "Unit": item.get("item_unit", ""),
                            "Unit Price": item.get("unit_item_price", ""),
                            "Description": item.get("item_desc", ""),
                        }
                    )
                    rows.append(row)

        df = pd.DataFrame(rows)

        cloud_url = export_to_excel_and_upload(
            df, "sales_invoices.xlsx", folder="exports"
        )

        return jsonify(
            {
                "status_code": "INV-000",
                "message": "Exported sales invoices",
                "url": cloud_url,
            }
        )

    except Exception as e:
        return jsonify({"status_code": "INV-999", "message": str(e)}), 500


@app.route("/api/export/purchase_invoices", methods=["GET"])
def export_purchase_invoices():
    try:
        start_date = request.args.get("start_date")
        end_date = request.args.get("end_date")
        time_field = request.args.get("time_field", "invoice_date")
        company_ids = _get_company_ids(request)

        if start_date and end_date:
            start = datetime.fromisoformat(start_date)
            end = datetime.fromisoformat(end_date)
            invoices = export_service.get_purchase_invoices_by_date_range(
                start,
                end,
                company_ids=company_ids or None,
                time_field=time_field,
            )
        else:
            invoices = export_service.get_all_purchase_invoices(
                company_ids=company_ids or None,
                time_field=time_field,
            )

        rows = []

        for inv in invoices:
            # Siapkan teks pajak (gabungan dari semua pajak)
            tax_lines = []
            for tax in inv.tax or []:
                tax_lines.append(
                    f"Tax Type: {tax.get('tax_type')}\n"
                    f"Tax Amount: {inv.currency} {tax.get('tax_amount')}\n"
                )
            tax_text = "\n".join(tax_lines).strip()

            # Siapkan teks pajak (gabungan dari semua pajak)
            other_cost_lines = []
            for other_cost in inv.other_costs or []:
                other_cost_lines.append(
                    f"Other Cost Type: {other_cost.get('other_cost_type')}\n"
                    f"Other Cost Amount: {inv.currency} {other_cost.get('other_cost_amount')}\n"
                )
            other_cost_text = "\n".join(other_cost_lines).strip()

            base_info = {
                "Invoice Number": inv.invoice_number,
                "Vendor Name": (
                    inv.firms_name.get("name")
                    if isinstance(inv.firms_name, dict)
                    else inv.firms_name
                ),
                "Invoice Date": inv.invoice_date,
                "Due Date": inv.due_date,
                "Currency": inv.currency,
                "Total Invoice": inv.total_invoice,
                "Taxes": tax_text,
                "Other Costs": other_cost_text,
                "Discount": inv.discount,
                "Status": inv.status,
                "Cloud URL": inv.cloud_url,
            }

            items = inv.items or []
            if not items:
                # Jika tidak ada item, tetap tambahkan 1 row kosong
                row = base_info.copy()
                row.update(
                    {
                        "Item Name": "",
                        "Quantity": "",
                        "Unit": "",
                        "Unit Price": "",
                        "Description": "",
                    }
                )
                rows.append(row)
            else:
                for item in items:
                    row = base_info.copy()
                    row.update(
                        {
                            "Item Name": item.get("item_name", ""),
                            "Quantity": item.get("item_qty", ""),
                            "Unit": item.get("item_unit", ""),
                            "Unit Price": item.get("unit_item_price", ""),
                            "Description": item.get("item_desc", ""),
                        }
                    )
                    rows.append(row)

        df = pd.DataFrame(rows)

        cloud_url = export_to_excel_and_upload(
            df, "purchase_invoice.xlsx", folder="exports"
        )

        return jsonify(
            {
                "status_code": "INV-000",
                "message": "Exported purchase invoices",
                "url": cloud_url,
            }
        )

    except Exception as e:
        return jsonify({"status_code": "INV-999", "message": str(e)}), 500


@app.route("/api/export/bank_statements", methods=["GET"])
def export_bank_statements():
    try:
        start_date = request.args.get("start_date")
        end_date = request.args.get("end_date")
        time_field = request.args.get("time_field", "transaction_date")
        company_ids = _get_company_ids(request)

        start = datetime.fromisoformat(start_date) if start_date else None
        end = datetime.fromisoformat(end_date) if end_date else None

        if start and end:
            transactions = export_service.get_bank_transactions_by_date_range(
                start,
                end,
                company_ids=company_ids or None,
                time_field=time_field,
            )
        else:
            transactions = export_service.get_all_bank_transactions(
                company_ids=company_ids or None
            )

        df = pd.DataFrame(transactions)
        cloud_url = export_to_excel_and_upload(
            df, "bank_statements.xlsx", folder="exports"
        )
        return jsonify(
            {
                "status_code": "INV-000",
                "message": "Exported bank statements",
                "url": cloud_url,
            }
        )

    except Exception as e:
        return jsonify({"status_code": "INV-999", "message": str(e)}), 500


@app.route("/api/dashboard/overview", methods=["GET"])
def get_dashboard_data():
    company_ids = _get_company_ids(request)
    data = dashboard.get_dashboard_data(company_ids=company_ids or None)
    return (
        jsonify(
            {
                "status_code": "INV-000",
                "message": "Dashboard data retrieved",
                "data": data,
            }
        ),
        200,
    )


@app.route("/api/logs/<doc_class>", methods=["GET"])
def get_paginated_log(doc_class: str):

    # Validate doc_class
    allowed_classes = doc_map._lower_to_proper_case_map.keys()
    if doc_class.lower() not in allowed_classes:
        return (
            jsonify(
                {
                    "status_code": "INV-999",
                    "message": f"Invalid document type\n Must be one of {doc_map.pydantic_models.keys()} ",
                }
            ),
            400,
        )

    DocTable = doc_map.get_log_model(doc_class)
    allowed_fields = [c.name for c in DocTable.__table__.columns]
    return get_paginated_data(DocTable, allowed_fields, request)


@app.route("/api/<doc_class>/update/status", methods=["PUT"])
def update_status(doc_class):
    """
    Update multiple document logs to the same status.

    Path Param:
    - doc_class: 'invoice' | 'payment' | 'bank' | 'purchase'

    JSON Body:
    {
        "selected_docs": ["log_id_1", "log_id_2", ...],
        "status": "accepted" | "pending" | "rejected"
    }
    """
    try:
        allowed_classes = doc_map._lower_to_proper_case_map.keys()
        if doc_class.lower() not in allowed_classes:
            return (
                jsonify(
                    {
                        "status_code": "INV-999",
                        "message": f"Invalid document type\n Must be one of {allowed_classes} ",
                    }
                ),
                400,
            )

        body = request.get_json()
        selected_docs = body.get("selected_docs")
        status = body.get("status")

        if not selected_docs or not status:
            return (
                jsonify(
                    {
                        "status_code": "INV-999",
                        "message": "Both 'selected_docs' and 'status' must be provided",
                    }
                ),
                400,
            )

        # Validasi dan normalisasi status
        valid_status = {"pending", "accepted", "rejected"}
        status = str(status).lower()

        if status not in valid_status:
            return (
                jsonify(
                    {
                        "status_code": "INV-999",
                        "message": f"Invalid status '{status}', must be one of {list(valid_status)}",
                    }
                ),
                400,
            )

        for log_id in selected_docs:
            status_code, message = doc_db.update_log(status, log_id, doc_class)
            if status_code != 200:
                return jsonify({"status_code": "INV-999", "message": message}), 500

        return (
            jsonify(
                {
                    "status_code": "INV-000",
                    "message": "Successfully updated document(s)",
                }
            ),
            200,
        )

    except Exception as e:
        return jsonify({"status_code": "INV-999", "message": str(e)}), 500


@app.route("/api/<doctype>/log/<id>/update", methods=["PUT"])
def update_log(doctype, id):
    body = request.get_json()
    return doc_db.update_rejected_log_data(
        log_id=id, updated_data=body, doc_type=doctype
    )


@app.route("/api/<doctype>/log/<id>/update-class", methods=["PUT"])
def update_log_class(doctype, id):
    body = request.get_json()
    new_class = body.get("new_class")
    if not new_class:
        return (
            jsonify({"status_code": "INV-999", "message": "'new_class' is required"}),
            400,
        )
    return doc_db.update_rejected_log_class(
        log_id=id, current_type=doctype, new_type=new_class
    )


############################################################
#                   TRANSACTION API
#
############################################################


@app.route("/api/<model>/transactions", methods=["GET"])
def get_transactions(model):
    if model.lower() not in trans_map._lower_to_proper_case_map.keys():
        return (
            jsonify(
                {
                    "status_code": "INV-999",
                    "message": f"Invalid document type\n Must be one of {doc_map.pydantic_models.keys()} ",
                }
            ),
            400,
        )

    TransTable = trans_map.get_transaction_model(model)
    allowed_fields = [c.name for c in TransTable.__table__.columns]
    return get_paginated_data(TransTable, allowed_fields, request)


@app.route("/api/upload/transactions", methods=["POST"])
def submit_transaction():
    """
    Receive an Excel file containing the following columns (order agnostic):
    ["Date", "Description", "Debit", "Credit"]
    """
    try:
        files = request.files.getlist("file")
        company_name = request.form.get("company_name")
        company = (
            doc_db.get_company_by_name(company_name, request.database_id)
            if company_name
            else None
        )
        if not company:
            return (
                jsonify({"status_code": "INV-999", "message": "Invalid company"}),
                400,
            )
        if company.database_id != request.database_id or not has_company_access(
            request.user_id, company.id
        ):
            return (
                jsonify({"status_code": "INV-999", "message": "Forbidden"}),
                403,
            )

        company_id = company.id

        streams = []
        for file in files:
            file_ext = os.path.splitext(file.filename)[1].lstrip(".")
            if file_ext != "xlsx":
                return (
                    jsonify(
                        {
                            "status_code": "INV-997",
                            "message": f"Invalid document '{file.filename}', extension must be .xlsx",
                        }
                    ),
                    400,
                )
            b = BytesIO(file.read())
            b.seek(0)
            streams.append((file.filename, b))

        file_names = ",".join([name for name, _ in streams])
        session = session_local()
        task = BackgroundTask(
            task_type="transaction_upload",
            company_id=company_id,
            file_name=file_names,
        )
        session.add(task)
        session.commit()
        session.refresh(task)
        session.close()

        thread = Thread(
            target=_process_transactions_background,
            args=(task.id, streams, company_name, company_id),
        )
        thread.start()

        return {
            "status_code": "INV-000",
            "message": "Upload in progress",
            "task_id": task.id,
        }, 202
    except Exception as e:
        return jsonify({"status_code": "INV-999", "message": str(e)}), 500


# =======================================COMPANY==========================================
@app.route("/api/company", methods=["POST"])
def create_company():
    try:
        if not is_db_superadmin(request.user_id, request.database_id):
            return (
                jsonify({"status_code": "INV-999", "message": "Forbidden"}),
                403,
            )
        data = request.json
        name = data.get("company_name")
        desc = data.get("company_desc")

        if not name:
            return (
                jsonify(
                    {"status_code": "INV-001", "message": "Company name is required"}
                ),
                400,
            )

        db_id = getattr(request, "database_id", None)
        session = session_local()
        existing = (
            session.query(Company)
            .filter(Company.database_id == db_id, Company.company_name == name)
            .first()
        )
        if existing:
            session.close()
            return (
                jsonify(
                    {
                        "status_code": "INV-001",
                        "message": "Company name already exists",
                    }
                ),
                400,
            )

        company = Company(
            company_name=name,
            company_desc=desc,
            database_id=db_id,
        )
        session.add(company)
        session.commit()
        return (
            jsonify(
                {
                    "status_code": "INV-000",
                    "message": "Company created",
                    "data": company.to_dict(),
                }
            ),
            200,
        )
    except Exception as e:
        return jsonify({"status_code": "INV-999", "message": str(e)}), 500


@app.route("/api/company/<int:company_id>", methods=["PUT"])
def update_company(company_id):
    try:
        session = session_local()
        company = session.query(Company).filter_by(id=company_id).first()
        if not company:
            return (
                jsonify({"status_code": "INV-404", "message": "Company not found"}),
                404,
            )
        if company.database_id != request.database_id:
            return (
                jsonify({"status_code": "INV-999", "message": "Forbidden"}),
                403,
            )

        if not has_company_access(request.user_id, company_id):
            return (
                jsonify({"status_code": "INV-999", "message": "Forbidden"}),
                403,
            )

        data = request.json
        new_name = data.get("company_name", company.company_name)
        if new_name != company.company_name:
            existing = (
                session.query(Company)
                .filter(
                    Company.database_id == company.database_id,
                    Company.company_name == new_name,
                    Company.id != company.id,
                )
                .first()
            )
            if existing:
                return (
                    jsonify(
                        {
                            "status_code": "INV-001",
                            "message": "Company name already exists",
                        }
                    ),
                    400,
                )
            company.company_name = new_name
        company.company_desc = data.get("company_desc", company.company_desc)
        session.commit()

        return jsonify(
            {
                "status_code": "INV-000",
                "message": "Company updated",
                "data": company.to_dict(),
            }
        )
    except Exception as e:
        return jsonify({"status_code": "INV-999", "message": str(e)}), 500


@app.route("/api/company", methods=["GET"])
def get_companies():
    try:
        session = session_local()
        sort_by = request.args.get("sort_by", "updated_at")
        sort_order = request.args.get("sort_order", "desc")
        limit = int(request.args.get("limit", 10))
        offset = int(request.args.get("offset", 0))
        search = request.args.get("search")

        allowed_sort_fields = [
            "id",
            "company_name",
            "company_desc",
            "created_at",
            "updated_at",
        ]
        if sort_by not in allowed_sort_fields:
            return (
                jsonify(
                    {
                        "status_code": "INV-001",
                        "message": f"Invalid sort_by field: {sort_by}",
                    }
                ),
                400,
            )

        query = session.query(Company).filter(
            Company.database_id == request.database_id
        )
        if not is_db_superadmin(request.user_id, request.database_id):
            allowed_ids = get_user_company_ids(request.user_id)
            if allowed_ids:
                query = query.filter(Company.id.in_(allowed_ids))
            else:
                return (
                    jsonify(
                        {
                            "status_code": "INV-000",
                            "message": "Companies fetched",
                            "total_count": 0,
                            "data": [],
                        }
                    ),
                    200,
                )

        if search:
            query = query.filter(Company.company_name.ilike(f"%{search}%"))

        total_count = query.count()
        sort_column = getattr(Company, sort_by)
        query = query.order_by(
            desc(sort_column) if sort_order == "desc" else asc(sort_column)
        )
        companies = query.offset(offset).limit(limit).all()

        return jsonify(
            {
                "status_code": "INV-000",
                "message": "Companies fetched",
                "total_count": total_count,
                "data": [c.to_dict() for c in companies],
            }
        )
    except Exception as e:
        return jsonify({"status_code": "INV-999", "message": str(e)}), 500


@app.route("/api/access-token", methods=["GET"])
def get_session():
    get_accurate_session_id()
    return jsonify({"status_code": "INV-999", "message": str(e)}), 500


@app.route("/api/auth/login", methods=["POST"])
def login():
    data = request.json or {}
    email = data.get("email")
    password = data.get("password")
    token = authenticate(email, password)
    if not token:
        return (
            jsonify({"status_code": "INV-999", "message": "Invalid credentials"}),
            401,
        )
    payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
    perms = get_user_permissions(payload["user_id"])
    menu_tree = _build_menu_tree(perms)

    session = session_local()
    try:
        user = session.get(User, payload["user_id"])
        role_ids = [r.id for r in user.roles] if user else []
        company_ids = get_user_company_ids(payload["user_id"])
        companies = (
            session.query(Company).filter(Company.id.in_(company_ids)).all()
            if company_ids
            else []
        )
        company_list = [c.to_dict() for c in companies]
    finally:
        session.close()

    return (
        jsonify(
            {
                "status_code": "INV-000",
                "message": "Login success",
                "token": token,
                "user_id": payload["user_id"],
                "role_ids": role_ids,
                "companies": company_list,
                "menus": menu_tree,
            }
        ),
        200,
    )


@app.route("/api/auth/permissions", methods=["GET"])
@token_required
def get_permissions():
    perms = get_user_permissions(request.user_id)
    return (
        jsonify(
            {
                "status_code": "INV-000",
                "message": "Permissions fetched",
                "menus": _build_menu_tree(perms),
            }
        ),
        200,
    )


@app.route("/api/auth/create-role", methods=["POST"])
@token_required
def api_create_role():
    if not is_db_superadmin(request.user_id, request.database_id):
        return (jsonify({"status_code": "INV-999", "message": "Forbidden"}), 403)

    data = request.json or {}
    name = data.get("name")
    permission_ids = data.get("permissions", [])
    if not name:
        return (
            jsonify({"status_code": "INV-999", "message": "Missing role name"}),
            400,
        )
    if name.lower() == "superadmin":
        return (
            jsonify(
                {
                    "status_code": "INV-999",
                    "message": "Role name 'superadmin' is reserved",
                }
            ),
            400,
        )
    role = create_role(request.database_id, name, permission_ids)
    return (
        jsonify(
            {
                "status_code": "INV-000",
                "message": "Role created",
                "data": {"role_id": role.id, "name": role.name},
            }
        ),
        200,
    )


@app.route("/api/auth/assign-role-company", methods=["POST"])
@token_required
def api_assign_role_company():
    if not is_db_superadmin(request.user_id, request.database_id):
        return (jsonify({"status_code": "INV-999", "message": "Forbidden"}), 403)

    data = request.json or {}
    user_id = data.get("user_id")
    role_id = data.get("role_id")
    company_ids = data.get("company_ids", [])
    if not all([user_id, role_id]):
        return (
            jsonify({"status_code": "INV-999", "message": "Missing fields"}),
            400,
        )
    try:
        update_role_and_companies(user_id, role_id, company_ids)
        return (
            jsonify({"status_code": "INV-000", "message": "Updated"}),
            200,
        )
    except ValueError as e:
        return jsonify({"status_code": "INV-999", "message": str(e)}), 400
    except Exception as e:
        return jsonify({"status_code": "INV-999", "message": str(e)}), 500


@app.route("/api/auth/create-user", methods=["POST"])
@token_required
def api_create_user():
    if not is_db_superadmin(request.user_id, request.database_id):
        return (jsonify({"status_code": "INV-999", "message": "Forbidden"}), 403)

    data = request.json or {}
    email = data.get("email")
    password = data.get("password")
    name = data.get("name")
    photo = data.get("photo")
    if not all([email, password]):
        return (
            jsonify({"status_code": "INV-999", "message": "Missing fields"}),
            400,
        )
    try:
        user = create_user(request.database_id, email, password, name, photo)
        return (
            jsonify(
                {
                    "status_code": "INV-000",
                    "message": "User created",
                    "data": {"user_id": user.id, "email": user.email},
                }
            ),
            200,
        )
    except Exception as e:
        return jsonify({"status_code": "INV-999", "message": str(e)}), 500


@app.route("/api/auth/roles", methods=["GET"])
@token_required
def api_get_roles():
    search = request.args.get("search")
    roles = get_roles(request.database_id, search)
    data = [
        {
            "id": r.id,
            "name": r.name,
            "permissions": [{"id": p.id, "name": p.menu} for p in r.permissions],
        }
        for r in roles
    ]
    return (
        jsonify(
            {
                "status_code": "INV-000",
                "message": "Roles fetched",
                "data": data,
            }
        ),
        200,
    )


@app.route("/api/auth/users", methods=["GET"])
@token_required
def api_get_users():
    """Return paginated list of users for the current database."""
    if not is_db_superadmin(request.user_id, request.database_id):
        return jsonify({"status_code": "INV-999", "message": "Forbidden"}), 403

    try:
        sort_by = request.args.get("sort_by", "updated_at")
        sort_order = request.args.get("sort_order", "desc")
        limit = int(request.args.get("limit", 10))
        offset = int(request.args.get("offset", 0))

        allowed_fields = ["id", "email", "name", "created_at", "updated_at"]
        if sort_by not in allowed_fields:
            return (
                jsonify(
                    {
                        "status_code": "INV-999",
                        "message": f"Invalid sort_by field: {sort_by}",
                    }
                ),
                400,
            )

        users, total_count = get_users(
            request.database_id,
            sort_by=sort_by,
            sort_order=sort_order,
            limit=limit,
            offset=offset,
        )
        data = [
            {
                "id": u.id,
                "email": u.email,
                "name": u.name,
                "photo": u.photo,
                "created_at": u.created_at.isoformat() if u.created_at else None,
                "updated_at": u.updated_at.isoformat() if u.updated_at else None,
                "roles": [{"id": r.id, "name": r.name} for r in u.roles],
                "companies": [
                    {"id": c.id, "company_name": c.company_name} for c in u.companies
                ],
            }
            for u in users
        ]

        return (
            jsonify(
                {
                    "status_code": "INV-000",
                    "message": "Users fetched",
                    "total_count": total_count,
                    "data": data,
                }
            ),
            200,
        )
    except Exception as e:
        return jsonify({"status_code": "INV-999", "message": str(e)}), 500


@app.route("/api/auth/update-role-permissions", methods=["PUT"])
@token_required
def api_update_role_permissions():
    if not is_db_superadmin(request.user_id, request.database_id):
        return (jsonify({"status_code": "INV-999", "message": "Forbidden"}), 403)

    data = request.json or {}
    role_id = data.get("role_id")
    name = data.get("name")
    permission_ids = data.get("permissions", [])
    if not role_id:
        return (
            jsonify({"status_code": "INV-999", "message": "Missing fields"}),
            400,
        )
    if name and name.lower() == "superadmin":
        return (
            jsonify(
                {
                    "status_code": "INV-999",
                    "message": "Role name 'superadmin' is reserved",
                }
            ),
            400,
        )
    try:
        update_role_permissions(role_id, permission_ids, name)
        return (
            jsonify({"status_code": "INV-000", "message": "Updated"}),
            200,
        )
    except Exception as e:
        return jsonify({"status_code": "INV-999", "message": str(e)}), 500


@app.route("/api/auth/reset-password", methods=["POST"])
@token_required
def api_reset_password():
    """Allow users to reset their password or superadmins to reset others."""
    data = request.json or {}
    old_password = data.get("old_password")
    new_password = data.get("new_password")
    if not all([old_password, new_password]):
        return (
            jsonify({"status_code": "INV-999", "message": "Missing fields"}),
            400,
        )
    user_id = request.user_id
    try:
        reset_user_password(user_id, old_password, new_password)
        return jsonify({"status_code": "INV-000", "message": "Password updated"}), 200
    except Exception as e:
        return jsonify({"status_code": "INV-999", "message": str(e)}), 500


@app.route("/api/auth/create-database", methods=["POST"])
@token_required
def api_create_database():
    if not is_app_superadmin(request.user_id):
        return (jsonify({"status_code": "INV-999", "message": "Forbidden"}), 403)

    data = request.json or {}
    name = data.get("name")
    email = data.get("email")
    password = data.get("password")
    if not all([name, email, password]):
        return (
            jsonify({"status_code": "INV-999", "message": "Missing fields"}),
            400,
        )
    db = create_database_with_superadmin(name, email, password)
    return (
        jsonify(
            {
                "status_code": "INV-000",
                "message": "Database created",
                "data": {"database_id": db.id, "name": db.name},
            }
        ),
        200,
    )


if __name__ == "__main__":
    if args.command == "run":
        app.run(debug=False, port=5000)
    elif args.command == "migrate":
        print("Migrations completed")
    elif args.command == "create-app-superadmin":
        from getpass import getpass

        email = input("Email: ")
        password = getpass("Password: ")
        name = input("Name (optional): ") or None
        photo = input("Photo URL (optional): ") or None

        user = create_app_superadmin(email, password, name, photo)
        print(f"Created app superadmin with id {user.id}")
    elif args.command == "seed-permissions":
        generate_default_permissions()
        print("Default permissions inserted and superadmin roles updated")
