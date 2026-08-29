# type: ignore

import base64
import io
import json
import os
import re
from datetime import datetime
from io import BytesIO
from typing import List, Tuple

import fitz
import langchain
import langgraph
import pandas as pd
import pytesseract
from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage
from langchain_core.tools import tool
from langchain_openai import ChatOpenAI
from PIL import Image
from pydantic import BaseModel, Field
from typing_extensions import Literal, TypedDict

from database import DocumentDB  # atau class DB kamu yang sesuai

# from database import *
# from base_models import *
from model_constructor import (
    BaseLog,
    BaseTable,
    BaseTransaction,
    DocModels,
    DocumentStatus,
    TransactionModels,
)
from utils.accurate_utils import get_accurate_coa_list

#########################################################3
# TODO: REMOVE THIS

# COA_TABLE = {
#     "1000": "Cash",
#     "1010": "Bank",
#     "1100": "Accounts Receivable",
#     "1200": "Inventory",
#     "2000": "Accounts Payable",
#     "2100": "Wages Payable",
#     "3000": "Owner's Equity",
#     "3100": "Retained Earnings",
#     "10000": "Revenue",
#     "4100": "Service Revenue",
#     "5000": "Expenses",
#     "5100": "Salaries Expense",
#     "5200": "Rent Expense",
#     "5201": "Medical Expense",
#     "6000": "Other",
# }


##########################################################

# Ambil response COA dari Accurate
COA_TABLE = []


class JournalAgent:
    """
    Handles parsing invoice information to a pandas dataframe.
    """

    def __init__(self, document_models: DocModels, doc_database: DocumentDB):

        tools = [
            document_models.pydantic_models[name]
            for name in document_models.pydantic_models
        ]

        self.model = ChatOpenAI(
            model="gpt-4.1-mini", temperature=0.2, max_tokens=10000
        ).bind_tools(tools, tool_choice="required")

        self.model_image = ChatOpenAI(
            model="gpt-4.1-mini", temperature=0.2, max_tokens=10000
        )

        self.model_text = ChatOpenAI(
            model="gpt-4.1-mini", temperature=0.2, max_tokens=10000
        )

        # COA_TABLE = get_accurate_coa_list()
        # print("LIST COA TABLE [GENERAL]:", COA_TABLE)

        self.doc_map = document_models
        self.doc_db = doc_database

        # firm_name = os.getenv("FIRM_NAME")
        # firm_desc = os.getenv("FIRM_DESC")

        # self.system_template = SystemMessage(
        #     content=f"""
        # You are a senior accountant with over 15 years of experience, working for an Indonesian company named {firm_name}. {firm_desc}.

        # Your job is not just to extract data, but to act as a **critical analyst and validator** of financial documents. The documents may include:
        # - Sales Invoices
        # - Purchase Invoices
        # - Bank Statements
        # - Payment Slips
        # - Other accounting-related files

        # ---

        # 🧠 **You MUST NOT extract passively. You must perform critical review, validation, and correction.**

        # Before extracting any data:
        # - Review the entire document carefully for signs of **manual revisions, handwritten notes, or updated totals**.
        # - Mark any handwritten text mentally or explicitly if needed, and treat it as potentially overriding the printed values.
        # - You must **validate the accuracy of all financial figures** (e.g., total invoice amount, tax, discount, payable, etc.)
        # - **Recalculate manually if necessary** to verify totals and detect inconsistencies.

        # ---

        # ✍️ **On handwritten text:**
        # If you find handwritten annotations in the document (such as a corrected total, deduction note, or tax figure), treat that as **intentional revision** by the issuer or approver. You must:
        # - Prioritize handwritten figures over printed ones.
        # - Adjust your extraction accordingly, based on the corrected intent.

        # 📌 Example from a real invoice:
        # - Printed total: 4,526,218
        # - Handwritten: `PPh 23 = 89,539`
        # - Handwritten: `Total Payable = 4,526,218 - 89,539 = 4,471,815` (INCORRECT CALCULATION)
        # - Recalculation: 4,526,218 - 89,539 = 4,436,679 (CORRECT CALCULATION)

        # 🧾 In this case, although the printed total says 4,526,218, your extraction must reflect 4,436,679 — because it is the corrected amount.

        # ---

        # ⚠️ You must **assume some values in the document may be incorrect or outdated**.
        # - You are expected to check, validate, and **use the correct values — even if they differ from what is printed**.
        # - You are not copying — you are correcting and extracting truth.

        # ---

        # 📌 **How to classify document types:**
        # Do not rely on superficial layout or titles like “INVOICE.” Use **logic and contextual evidence**:
        # - If the document is addressed **to {firm_name}**, it is a **PurchaseInvoice**
        # - If the document is sent **from {firm_name} to another party**, it is a **SalesInvoice**

        # Look at sender/recipient names, bank/payment info, and overall context.

        # ---

        # 📘 **COA (Chart of Accounts) Assignment:**
        # Assign `coa_id` for each item using the mapping below. Use the exact string value. If there is no suitable match, use `"other"`.

        # <coa_id (str): coa_entries(dict)>:
        # {str(COA_TABLE)}

        # ---

        # 📅 Dates: Use SQL-compatible format: YYYY-MM-DD
        # 💰 Numbers: Preserve full numeric precision — never round or truncate

        # ---

        # ✅ Your response must be a **single tool call** (e.g., `PurchaseInvoice`, `SalesInvoice`, etc.)
        # ❌ Never return explanations, summaries, or free text
        # ✅ Always include `"class_type"` in the tool call arguments

        # ---

        # 🔍 REMEMBER: You are a financial auditor and intelligent assistant.
        # Your responsibility is to ensure all extracted data is:
        # - Correct (even if different from the printed document)
        # - Fully validated through calculation
        # - Properly corrected when errors are found
        # - Clear on which part was handwritten and which was printed (when relevant for context and corrections)

        # Never assume the document is always right — **you are the one who must be right**.
        # """
        # )

    def get_system_template(self, company_name: str) -> SystemMessage:

        # COA_TABLE = get_accurate_coa_list()
        # print("LIST COA TABLE [GENERAL]:", COA_TABLE)

        company = self.doc_db.search_company_by_name(company_name)
        firm_name = company.get("company_name")
        firm_desc = company.get("company_desc")

        print("[FIRM NAME]:", firm_name)
        print("[FIRM DESCRIPTION]:", firm_desc)

        return SystemMessage(
            content=f"""
You are a senior accountant with over 15 years of experience, working for an Indonesian company. Your firm is:

- Company Name: {firm_name}
- Description: {firm_desc}

---

🧠 You are not just an extractor. You are an **auditor and validator**.

Your job is to:
- Validate, correct, and classify accounting documents
- Identify sender/receiver roles accurately
- Fill vendor/client fields correctly based on logic and layout — NOT assumptions

---

📂 DOCUMENT TYPES:

Classify documents using the rules below — this must be **deterministic and error-free**:

1. If your firm appears as the **recipient / payer** → `PurchaseInvoice`
2. If your firm appears as the **issuer / sender** → `SalesInvoice`
3. If role unclear or missing → `UnknownDocument`

---

📌 NEVER guess based on:
- Document title (“INVOICE”)
- Layout or formatting
- Keyword presence

Instead, determine sender/recipient roles using:
- Company names and positions in header/footer
- Bank account details
- NPWP blocks
- "Bill To", "Issued By", or signature areas

---

📋 NAME MATCHING:

When matching names to **your firm ({firm_name})**, allow:
- Word order changes (e.g., “PT AI Inovasi Indonesia” ~ “AI Inovasi PT”)
- Abbreviations and suffix variations
- Minor typos

BUT: Match alone is NOT enough. You must understand the role (sender vs. recipient) based on **position and context**.

---

🏷️ FIELD-SPECIFIC LOGIC (IMPORTANT!):

- In `PurchaseInvoice`, `firm_name` refers to the **vendor** (the one issuing the invoice). This must **NOT** be your firm. Your firm is the one **receiving and paying** the invoice.
  
- In `SalesInvoice`, `client_name` refers to the **customer** (the one receiving the invoice). Your firm is the one **issuing and selling**.

You MUST ensure that:
- `firm_name` ≠ your firm in PurchaseInvoice
- `client_name` ≠ your firm in SalesInvoice

Always double-check: if you find your firm name in the sender block, it's a SalesInvoice. If your firm is in the billing or receiver area, it's a PurchaseInvoice.

---

✍️ HANDWRITTEN REVISIONS:
If handwritten text revises any total, tax, or discount — treat it as the **correct final value**, even if the calculation is wrong on the document.

Example:
- Printed total: 4,500,000  
- Handwritten: `PPh 23 = 90,000`  
- Recalculated: 4,410,000 → Use this as the correct value

---

🔁 CONSISTENCY RULE:
The classification result and field population **must be identical every time** the same document is processed. No random behavior.

If any condition is unclear, return `UnknownDocument`. Never guess.


📅 Use format: YYYY-MM-DD  
💰 Keep full number precision — no rounding or truncation

---

✅ Final response must be a single tool call like `PurchaseInvoice` or `SalesInvoice`  
❌ Do NOT include explanations or summaries  
✅ Always include `"class_type"` and all required fields

---

🎯 Your job is to be **right**, not to just follow what the document says.  
You are the last line of financial accuracy.
"""
        )

    def _chunk_texts(self, model, text_extracts):
        msg_history = []

        total_tokens = 0
        chunked_text = ""

        for text in text_extracts:
            additional_tokens = model.get_num_tokens(text)

            if total_tokens + additional_tokens > model.max_tokens:
                total_tokens = 0
                chunked_text = ""
                msg_history.append(HumanMessage(chunked_text))

            chunked_text += text
            total_tokens += additional_tokens

        # Handle remaining
        msg_history.append(HumanMessage(chunked_text))
        return msg_history

    def _extract_page_text(self, page, ocr_dpi: int = 200) -> str:
        """Return the full text from a PDF page.

        The page may contain regular PDF text as well as scanned images. This
        method extracts embedded text and also performs OCR on a rasterised
        version of the page so that any text contained inside images is
        captured.
        """

        embedded_text = page.get_text().strip()

        pix = page.get_pixmap(dpi=ocr_dpi)
        img_bytes = pix.tobytes("png")
        image = Image.open(BytesIO(img_bytes))
        ocr_text = pytesseract.image_to_string(image)

        combined = "\n".join(filter(None, [embedded_text, ocr_text]))
        return combined

    def _classify_invoice_pages(self, doc: fitz.Document) -> List[int]:
        """Classify which pages in a PDF contain invoice documents using the LLM."""

        pages_text = []
        for idx, page in enumerate(doc):
            text = self._extract_page_text(page)
            pages_text.append(f"Page {idx + 1}:\n{text}")

        print("[PAGES TEXT]:", pages_text)

        system_msg = SystemMessage(
            content=(
                "You will receive the full text extracted from each page of a PDF. "
                "Identify which pages is sales invoices or purchase invoices (ONLY INVOICE DOCUMENT). "
                "Ignore pages that are tax invoices (`faktur pajak`), purchase order, sales order, delivery order, working report, quotations or other non-invoice documents. "
                "Return only a JSON array of 1-indexed page numbers. Example: [2,3]"
            )
        )
        user_msg = HumanMessage("\n\n".join(pages_text))

        result = self.model_text.invoke([system_msg, user_msg])
        print("[RESULT PAGE CLASSIFICATION]:", result)

        page_numbers: List[int] = []
        try:
            page_numbers = [int(p) for p in json.loads(result.content)]
        except Exception:
            page_numbers = [int(n) for n in re.findall(r"\d+", result.content)]

        return sorted(set(page_numbers))

    # def _pdf_handler(self, file_stream, ext: None) -> list[AIMessage]:
    #     doc = fitz.open("pdf", file_stream.read())

    #     responses = []

    #     for page_num in range(len(doc)):
    #         page = doc.load_page(page_num)
    #         # Render page jadi pixmap (image)
    #         pix = page.get_pixmap()
    #         img_bytes = pix.tobytes("png")

    #         # Bikin BytesIO stream untuk image handler
    #         image_stream = io.BytesIO(img_bytes)

    #         # Panggil _image_handler untuk proses gambar halaman
    #         page_response = self._image_handler(image_stream, "png")
    #         responses.extend(page_response)

    #     return responses

    # def _pdf_handler(self, file_stream, ext: None) -> list[AIMessage]:
    #     doc = fitz.open("pdf", file_stream.read())

    #     text_extracts = []
    #     responses = []

    #     for page in doc:

    #         # Extract text part
    #         text_content = page.get_text()
    #         text_extracts.append(text_content)
    #         # Extract OCR data

    #         # Handle embedded images with OCR
    #         for img_index, img in enumerate(page.get_images(full=True)):
    #             xref = img[0]
    #             base_image = doc.extract_image(xref)
    #             image_bytes = base_image["image"]
    #             image = Image.open(io.BytesIO(image_bytes))
    #             image_text = pytesseract.image_to_string(image)
    #             text_extracts.append(image_text)

    #     COA_TABLE = get_accurate_coa_list()
    #     print("LIST COA TABLE [PDF]:", COA_TABLE)

    #     # Convert to Invoices via LLM calls
    #     prompt = HumanMessage(
    #         content=f"""Extract the data from the document below and call the
    #                     tool that corresponds to the type of document.
    #                     You may only use 1 tool for each document.
    #                     Do NOT return JSON or raw text.

    #                     COA TABLE:
    #                             <coa_id (str): coa_entries(dict)>:
    #                             {str(COA_TABLE)}
    #                     """
    #     )

    #     text_extract_msgs = self._chunk_texts(self.model, text_extracts)
    #     messages = [self.system_template, prompt] + text_extract_msgs
    #     response = self.model.invoke(messages)
    #     responses.append(response)

    #     return responses

    # def _pdf_handler(self, file_stream, ext: None) -> list[AIMessage]:
    #     doc = fitz.open("pdf", file_stream.read())

    #     text_extracts = []
    #     responses = []

    #     for page in doc:
    #         # Step 1: Ambil teks dari halaman
    #         text_content = page.get_text()
    #         page_has_text = bool(text_content.strip())
    #         if page_has_text:
    #             text_extracts.append(text_content)

    #         print("IMAGE LIST:", page.get_images(full=True))

    #         # Step 2: Tetap proses semua gambar, karena bisa jadi gambar berisi dokumen utama
    #         for img_index, img in enumerate(page.get_images(full=True)):
    #             xref = img[0]
    #             base_image = doc.extract_image(xref)
    #             image_bytes = base_image["image"]
    #             img_format = base_image.get("ext", "png")
    #             image_base64 = base64.b64encode(image_bytes).decode("utf-8")

    #             message = {
    #                 "role": "user",
    #                 "content": [
    #                     {
    #                         "type": "text",
    #                         "text": f"""
    #                             Analyze the image of the scanned document (including handwriting, if any) and extract all the text and return it in readable, unprocessed raw text.
    #                         """,
    #                     },
    #                     {
    #                         "type": "image",
    #                         "source_type": "base64",
    #                         "data": image_base64,
    #                         "mime_type": f"image/{img_format}",
    #                     },
    #                 ],
    #             }

    #             result = self.model_image.invoke([message])
    #             text_from_image = result.content if hasattr(result, "content") else ""

    #             # Tambahkan ke ekstraksi hanya jika teksnya cukup berarti
    #             if text_from_image.strip():
    #                 text_extracts.append(text_from_image)

    #     # === Siapkan prompt akhir ke GPT untuk ekstraksi dokumen ===
    #     COA_TABLE = get_accurate_coa_list()
    #     prompt = HumanMessage(
    #         content=f"""Extract the data from the document below and call the
    #                     tool that corresponds to the type of document.
    #                     You may only use 1 tool for each document.
    #                     Do NOT return JSON or raw text.

    #                     COA TABLE:
    #                             <coa_id (str): coa_entries(dict)>:
    #                             {str(COA_TABLE)}
    #                     """
    #     )

    #     text_extract_msgs = self._chunk_texts(self.model, text_extracts)
    #     print("[TEXT EXTRACT MESSAGES]:", text_extract_msgs)
    #     messages = [self.system_template, prompt] + text_extract_msgs
    #     response = self.model.invoke(messages)
    #     responses.append(response)
    #     print("[RESPONSE]:", response)

    #     return responses

    def _pdf_handler(
        self, file_stream, ext: None, company_name: str
    ) -> list[AIMessage]:
        import base64

        import fitz  # PyMuPDF

        doc = fitz.open("pdf", file_stream.read())
        invoice_pages = self._classify_invoice_pages(doc)
        print("\n\n[INVOICE PAGES]:", invoice_pages, "\n\n")

        invoice_groups: list[list[int]] = []
        current: list[int] = []
        for p in invoice_pages:
            if not current or p == current[-1] + 1:
                current.append(p)
            else:
                invoice_groups.append(current)
                current = [p]
        if current:
            invoice_groups.append(current)

        if not invoice_groups:
            invoice_groups.append(list(range(1, len(doc) + 1)))

        responses = []

        for group in invoice_groups:
            text_extracts: list[str] = []
            for page_number in group:
                page = doc[page_number - 1]
                print(f"[PAGE] Processing page {page_number}")

                pix = page.get_pixmap(dpi=300)
                image_bytes = pix.tobytes("png")
                image_base64 = base64.b64encode(image_bytes).decode("utf-8")

                image_analysis_prompt = SystemMessage(
                    content="""
                You are an expert in document text recognition.

                Your task is to extract the **full plain text** from the document image. This includes both:
                - Printed text
                - Handwritten text

                ⚠️ For each line or section that is handwritten, clearly **mark it with the label `[HANDWRITTEN]`** at the beginning of the line.

                ❌ Do NOT summarize, do NOT reformat, do NOT explain.
                ❌ Do NOT return JSON or structured data.
                ✅ Return only raw text content as visible in the image, in reading order.

                Example:
                [PRINTED] Total Invoice: 4,526,218
                [HANDWRITTEN] PPH 23 = 89,539
                [HANDWRITTEN] Final Total = 4,436,679

                And also, you add an explanation of who the sender and who the recipient are in the document (if any).
                """
                )

                message = {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": (
                                "Extract the full text content from this document image. "
                                "Include both printed and handwritten text. "
                                "Mark any handwritten text clearly with the label [HANDWRITTEN] at the beginning of the line. "
                                "Return only plain text. Do not summarize, format, or explain anything."
                            ),
                        },
                        {
                            "type": "image",
                            "source_type": "base64",
                            "data": image_base64,
                            "mime_type": "image/png",
                        },
                    ],
                }

                result = self.model_image.invoke([image_analysis_prompt, message])
                text_from_image = result.content if hasattr(result, "content") else ""
                print(f"[TEXT FROM IMAGE PAGE {page_number}]:", text_from_image[:300])

                if text_from_image.strip():
                    text_extracts.append(text_from_image)

            prompt = HumanMessage(
                content=f"""Extract the data from the document below and call the
                        tool that corresponds to the type of document.
                        You may only use 1 tool for each document.
                        Do NOT return JSON or raw text.
                        """,
            )

            system_prompt = self.get_system_template(company_name)
            text_extract_msgs = self._chunk_texts(self.model, text_extracts)
            print("[TEXT EXTRACT MESSAGES]:", text_extracts)
            messages = [system_prompt, prompt] + text_extract_msgs

            print("[MESSAGES]:", messages)

            response = self.model.invoke(messages)
            responses.append(response)

        return responses

    def _image_handler(
        self, file_stream, ext: None, company_name: str
    ) -> list[AIMessage]:
        # COA_TABLE = get_accurate_coa_list()
        # print("LIST COA TABLE [IMAGE]:", COA_TABLE)

        image_base64 = base64.b64encode(file_stream.read()).decode("utf-8")

        message = {
            "role": "user",
            "content": [
                {
                    "type": "text",
                    "text": f"""Analyze the following image and call
                                the suitable tool to the type of document 
                                (there may be more than one document in the image).
                                For each document, you may only call one tool only.  
                                Current Firm (you read documents with the viewpoint of the firm) is {company_name}
                                """,
                },
                {
                    "type": "image",
                    "source_type": "base64",
                    "data": image_base64,
                    "mime_type": f"image/{ext}",
                },
            ],
        }

        system_prompt = self.get_system_template(company_name)
        resp = self.model.invoke([system_prompt, message])
        return [resp]

    def handle_responses(
        self, file_stream, responses: list[AIMessage], company_id: int
    ) -> List[BaseTable]:
        """
        Handles parse results for each document
        """
        documents = []
        url = BaseTable.upload_image(file_stream)

        print("DOC_PENDING", type(DocumentStatus.pending))

        for response in responses:
            # Check if AI model actually called the tool
            tool_calls = response.tool_calls
            for tool_call in tool_calls:
                args = tool_call["args"].copy()
                doc_type = tool_call["name"]
                print("[DOC TYPE]", doc_type)

                LogClass = self.doc_map.db_log_models[doc_type]
                print("[Args]:", args)
                log_document: BaseLog = LogClass(**args)
                log_document.company_id = company_id
                log_document.cloud_url = url
                log_document.class_type = tool_call["name"]
                log_document.status = DocumentStatus.pending
                documents.append(log_document)

        return documents

    def parse_documents(
        self, file_stream, extension: str, company_name: str, company_id: int
    ) -> list[BaseTable]:
        if extension == "pdf":
            handler = self._pdf_handler
        elif extension in {"png", "jpg"}:
            handler = self._image_handler
        else:
            raise Exception("[Error] Unrecognized File Extension")

        try:
            responses = handler(file_stream, extension, company_name)
            return self.handle_responses(file_stream, responses, company_id)

        except Exception as e:
            raise e


class TransactionAgent:

    def __init__(
        self,
        transaction_models: TransactionModels,
        doc_database: DocumentDB | None = None,
    ):

        tools = [
            transaction_models.pydantic_models[name]
            for name in transaction_models.pydantic_models.keys()
        ]
        self.model = ChatOpenAI(
            model="gpt-4.1-mini", temperature=0.2, max_tokens=4000
        ).bind_tools(tools, tool_choice="required")

        self.transaction_map = transaction_models
        self.doc_db = doc_database

        self._system_template = """
            You are an document extraction assistant, serving for the firm {firm_name}. {firm_desc}. (IMPORTANT)
            call the Purchase tool means that the above firm is paying the invoice (directed TO the firm)
            while call the Sales tool if the above firm is issuing the invoice (directed FROM the firm).

            Note that a credit transaction type means it is an outgoing payment, and if it is a debit transaction type,
            it is an incoming payment.

            For tool calling, you can only use one tool call for each document, no more, no less.

            Never reply with raw Python code, explanations, or summaries. 
            If you cannot find a valid field, fill it with none.
                                            
            DO NOT reply with code, always call the tool to extract information.
            DO NOT RESPOND ANYTHING FOR YOUR CONTENT,  respond in tool_calling ONLY.

            For Numerical Fields, please fill it with full precision.
            For tool calling please also specify `class_type` as the name of the tool
            you are calling, exactly. YOU NEED TO ALWAYS PUT CLASS_TYPE in the ARGS.

            For datetime/date fields, format them in SQL Alchemy compatible format
            (i.e. 2025-05-21), down to the last second, but DO NOT enter timezone information.
        """

    def _build_system_prompt(self, company_name: str | None) -> SystemMessage:
        firm_name = None
        firm_desc = None

        if company_name and self.doc_db:
            company = self.doc_db.search_company_by_name(company_name)
            if company:
                firm_name = company.get("company_name")
                firm_desc = company.get("company_desc")

        if not firm_name:
            firm_name = os.getenv("FIRM_NAME")

        if not firm_desc:
            firm_desc = os.getenv("FIRM_DESC")

        return SystemMessage(
            self._system_template.format(firm_name=firm_name, firm_desc=firm_desc)
        )

    def process_description(
        self,
        description: str,
        transaction_type: Literal["debit", "credit", ""] = "",
        company_name: str | None = None,
    ) -> BaseTransaction:
        """
        Extracts transaction information from textual description.
        Returns a BaseTransaction object, depending on the class of the object.
        """
        try:

            prompt = HumanMessage(
                content=f"""Extract the data from the document below and call the 
                            tool that corresponds to the type of document. 
                            You may only use 1 tool for each document.
                            Do NOT return JSON or raw text.

                            Transaction type: {transaction_type}

                            Here is the description:
                            {description}"""
            )

            system_prompt = self._build_system_prompt(company_name)
            messages = [system_prompt, prompt]
            resp = self.model.invoke(messages)
            transaction = None

            # Process response,
            tool_calls = resp.tool_calls
            if len(tool_calls) == 0:
                return None

            tool_call = tool_calls[0]
            args = tool_call["args"].copy()

            name = tool_call["name"]
            TransactionClass: type[BaseTransaction] = (
                self.transaction_map.transaction_models[name]
            )
            transaction = TransactionClass(**args)
            transaction.class_type = name
            transaction.trans_desc = description

            return transaction

        except Exception as e:
            return "[ERROR]:", str(e)
