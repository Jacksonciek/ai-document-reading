# type: ignore

import base64

# type: ignore
import os
import random
from datetime import date, datetime

import requests
from dotenv import load_dotenv
from openai import OpenAI

from utils.accurate_token_manager import get_current_token, save_or_update_token

load_dotenv()

# ACCURATE ONLINE
ACCURATE_EMAIL = os.getenv("ACCURATE_EMAIL")
ACCURATE_PASS = os.getenv("ACCURATE_PASS")
ACCURATE_DB = os.getenv("ACCURATE_DB")
CLIENT_ID = os.getenv("ACCURATE_CLIENT_ID")
CLIENT_SECRET = os.getenv("ACCURATE_CLIENT_SECRET")
REDIRECT_URI = os.getenv("ACCURATE_REDIRECT_URI")
ACCURATE_SCOPE = os.getenv("ACCURATE_SCOPE")
ACCURATE_CODE_AUTH = os.getenv("ACCURATE_CODE_AUTH")


clientGpt = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))


inventoryMapAccountType = {
    "sales": "REVENUE",
    "purchase": "INVENTORY",
    "unbilled": "ACCOUNT_PAYABLE",
    "inventory": "INVENTORY",
    "transit": "INVENTORY",
    "cogs": "COGS",
    "discount": "REVENUE",
}

nonInventoryMapAccountType = {
    "sales": "REVENUE",
    "purchase": "INVENTORY",
    "unbilled": "ACCOUNT_PAYABLE",
    "inventory": "INVENTORY",
    "transit": "INVENTORY",
    "cogs": "COGS",
    "discount": "REVENUE",
    "expense": "EXPENSE",
}

# Mapping for item fields to account types
fieldToAccountTypeMapping = {
    "salesGlAccountNo": "sales",
    "purchaseRetGlAccountNo": "expense",
    "salesRetGlAccountNo": "sales",
    "salesDiscountGlAccountNo": "discount",
    "inventoryGlAccountNo": "inventory",
    "goodTransitGlAccountNo": "transit",
    "cogsGlAccountNo": "cogs",
}

# COA fields required for each item type
itemTypeCOAFields = {
    "INVENTORY": [
        "salesGlAccountNo",
        "purchaseRetGlAccountNo",
        "salesRetGlAccountNo",
        "salesDiscountGlAccountNo",
        "inventoryGlAccountNo",
        "goodTransitGlAccountNo",
        "cogsGlAccountNo",
    ],
    "NON_INVENTORY": [
        "salesGlAccountNo",
        "purchaseRetGlAccountNo",
        "salesRetGlAccountNo",
        "salesDiscountGlAccountNo",
    ],
    "SERVICE": ["salesGlAccountNo", "salesDiscountGlAccountNo"],
    "GROUP": ["salesGlAccountNo", "salesDiscountGlAccountNo"],
}

# Parent accounts to avoid (these are header accounts)
PARENT_ACCOUNTS_TO_AVOID = [
    "Receivable",
    "Beban Operasional",
    "Pendapatan Operasional",
    "ACCOUNT_RECEIVABLE",
    "EXPENSE",
    "REVENUE",
]


def generate_customer_code(prefix: str, digit_count: int = 6):
    angka = [str(random.randint(0, 9)) for _ in range(digit_count)]
    return prefix + "".join(angka)


def get_access_token_accurate(code: str):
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
    print("RESULT GET ACCESS TOKEN ACCURATE:", result)

    try:
        return result
    except Exception:
        return (
            f"""
        Gagal decode JSON dari Accurate.<br>
        Status Code: {response.status_code}<br>
        Response Text:<br><pre>{response.text}</pre>
        """,
            500,
        )


def refresh_accurate_token(refresh_token, company_id: int):
    url = "https://account.accurate.id/oauth/token"
    credentials = f"{CLIENT_ID}:{CLIENT_SECRET}"
    b64_credentials = base64.b64encode(credentials.encode()).decode()

    headers = {
        "Authorization": f"Basic {b64_credentials}",
        "Content-Type": "application/x-www-form-urlencoded",
    }
    data = {
        "grant_type": "refresh_token",
        "refresh_token": refresh_token,
    }

    response = requests.post(url, headers=headers, data=data)
    if response.status_code == 200:
        tokens = response.json()
        access_token = tokens["access_token"]
        refresh_token = tokens["refresh_token"]
        save_or_update_token(access_token, refresh_token, company_id)
        return access_token
    else:
        raise Exception(f"Failed to refresh token: {response.text}")


def get_accurate_session_id(db_id: str = ACCURATE_DB, company_id: int | None = None):
    try:
        token = get_current_token(company_id)
        if not token:
            return {"error": "Token not found in database"}, 500

        access_token = token.access_token
        url = f"https://account.accurate.id/api/open-db.do?id={db_id}"
        headers = {"Authorization": f"Bearer {access_token}"}

        response = requests.get(url, headers=headers)

        # Handle expired token
        if response.status_code == 401:
            print("[INFO] Access token expired. Refreshing...")
            access_token = refresh_accurate_token(token.refresh_token, token.company_id)
            headers["Authorization"] = f"Bearer {access_token}"
            response = requests.get(url, headers=headers)

        result = response.json()
        result["access_token"] = access_token

        print("[ACCESS TOKEN]:", result.get("access_token"))
        print("[SESSION ID]:", result.get("session"))

        if response.status_code == 200:
            return result, 200
        else:
            return result, response.status_code

    except Exception as e:
        return {"error": str(e)}, 500


def get_accurate_coa_list():
    try:
        session_response, status = get_accurate_session_id()
        if status != 200:
            return {
                "status_code": "INV-999",
                "message": "Failed to retrieve session info",
                "data": session_response,
            }, status

        print("[SESSION RESPONSE]:", session_response)

        access_token = session_response.get("access_token")
        session_id = session_response.get("session")
        host = session_response.get("host")

        print("Access token:", access_token)
        print("Session ID:", session_id)
        print("Host:", host)

        if not all([access_token, session_id, host]):
            return {
                "status_code": "INV-999",
                "message": "Missing one of access_token, session_id, or host",
            }, 400

        url = f"{host}/accurate/api/glaccount/list.do?fields=id,name,no"
        headers = {
            "Authorization": f"Bearer {access_token}",
            "X-Session-ID": session_id,
        }

        response = requests.get(url, headers=headers)
        if response.status_code == 200:
            return response.json()["d"]
        else:
            return []

    except Exception as e:
        return []


def search_item_in_accurate(item_name, company_id: int | None = None):
    """Search for an item in Accurate system"""
    item_name = item_name.strip()

    session_response, status = get_accurate_session_id(company_id=company_id)
    if status != 200:
        return None

    access_token = session_response.get("access_token")
    session_id = session_response.get("session")
    host = session_response.get("host")

    headers = {"Authorization": f"Bearer {access_token}", "X-Session-ID": session_id}

    url = f"{host}/accurate/api/item/search-by-item-or-sn.do?keywords={item_name}"
    print("url:", url)

    try:
        response = requests.get(url, headers=headers)
        if response.status_code == 200:
            data = response.json()
            if data.get("s") and data.get("d") and len(data["d"]) > 0:
                print("[SEARCH ITEM]:", data)
                return data["d"][0]["no"]  # Return item number
        return None
    except Exception as e:
        print(f"Error searching item: {e}")
        return None


def get_coa_by_account_type(account_type, access_token, session_id):
    """Get COA accounts by account type"""
    headers = {"Authorization": f"Bearer {access_token}", "X-Session-ID": session_id}

    url = f"https://zeus.accurate.id/accurate/api/glaccount/list.do?fields=name,no&accountType={account_type}"

    try:
        response = requests.get(url, headers=headers)
        if response.status_code == 200:
            data = response.json()
            return data.get("d", [])
        else:
            print(
                f"Error fetching COA for {account_type}: {response.status_code} - {response.text}"
            )
            return []
    except Exception as e:
        print(f"Exception fetching COA for {account_type}: {e}")
        return []


def suggest_coa_account_with_chatgpt(
    item_name,
    item_description,
    available_coa,
    field_purpose="general",
    item_type="NON_INVENTORY",
    existing_accounts=None,
    firm_name: str = "",
    firm_desc: str = "",
):
    """Use ChatGPT to suggest the best COA account for an item with enhanced inventory handling"""
    if not available_coa:
        return None

    print("GET INTO SUGGESTION COA WITH GPT FOR INSERT ITEM")
    print(available_coa)

    # Filter out parent/header accounts
    filtered_coa = []
    for coa in available_coa:
        coa_name = coa.get("name", "")
        coa_no = coa.get("no", "")
        if "-" not in coa_no and len(coa_no) > 4:
            filtered_coa.append(coa)

    if not filtered_coa:
        return None

    # Limit COA list to avoid token limits
    coa_summary = [
        f"{coa.get('no', 'N/A')}: {coa.get('name', 'Unknown')}"
        for coa in filtered_coa[:25]
    ]

    # Build field-specific guidance
    field_guidance = ""
    if item_type == "INVENTORY":
        if field_purpose == "inventoryGlAccountNo":
            field_guidance = """
            This is for INVENTORY ASSET account - must be a balance sheet current asset account for tracking physical inventory.
            Look for accounts like: Persediaan Barang Dagang, Persediaan Bahan Baku, Inventory, Stock, Raw Materials, Finished Goods.
            Account type should be CURRENT_ASSET. Account number typically starts with 1 (100000-199999 range).
            """
        elif field_purpose == "goodTransitGlAccountNo":
            field_guidance = """
            This is for GOODS IN TRANSIT account - must be different from inventory account and track goods being shipped.
            Look for accounts like: Barang Dalam Perjalanan, Goods in Transit, Inventory in Transit.
            Must be different from the inventory account. Account number typically starts with 1.
            """
        elif field_purpose == "purchaseRetGlAccountNo":
            field_guidance = """
            This is for PURCHASE RETURN account - handles returns of purchased inventory.
            Look for accounts like: Retur Pembelian, Purchase Returns.
            Account type should be CONTRA_EXPENSE or EXPENSE. Starts with 5 or 6.
            Avoid account 1104.
            """
        elif field_purpose == "cogsGlAccountNo":
            field_guidance = """
            This is for COST OF GOODS SOLD - Harga Pokok Penjualan.
            Account type: COGS or EXPENSE. Number: 500000-699999.
            """
        elif field_purpose == "salesGlAccountNo":
            field_guidance = """
            This is for SALES REVENUE.
            Account type: REVENUE. Number: 400000-499999.
            """
        elif field_purpose == "salesRetGlAccountNo":
            field_guidance = """
            This is for SALES RETURN.
            Account type: CONTRA_REVENUE. Number: 400000-499999.
            """
        elif field_purpose == "salesDiscountGlAccountNo":
            field_guidance = """
            This is for SALES DISCOUNT.
            Account type: CONTRA_REVENUE. Number: 400000-499999.
            """
    else:
        if field_purpose == "salesGlAccountNo":
            field_guidance = """
            This is for SALES REVENUE of non-inventory (services).
            Look for: Penjualan Jasa, Pendapatan Jasa.
            """
        elif field_purpose == "salesDiscountGlAccountNo":
            field_guidance = """
            This is for SALES DISCOUNT.
            """
        elif field_purpose == "purchaseRetGlAccountNo":
            field_guidance = """
            This is for PURCHASE RETURN.
            """

    exclusion_note = ""
    if existing_accounts and field_purpose == "goodTransitGlAccountNo":
        inv_acc = existing_accounts.get("inventoryGlAccountNo")
        if inv_acc:
            exclusion_note = (
                f"\n⚠️ DO NOT select account {inv_acc}, already used for inventory."
            )

    item_context = f"""
    ITEM:
    - Name: {item_name}
    - Description: {item_description}
    - Type: {item_type}
    - Field: {field_purpose}

    BUSINESS:
    - Name: {firm_name}
    - Description: {firm_desc}
    """

    prompt = f"""
You are a senior Indonesian accountant using Accurate. Select the correct COA for this case.

{item_context}

REQUIREMENTS:
{field_guidance}

AVAILABLE COA:
{chr(10).join(coa_summary)}

{exclusion_note}

RULES:
❌ DO NOT pick 4-digit accounts like "1104" (parent).
❌ DO NOT pick accounts with dashes like "151-10".
✅ Only select leaf-level accounts (5+ digits).
✅ Match business logic, field purpose, and Indonesian terminology.

RESPONSE FORMAT:
Only return the account number like "510001".

Account Number:"""

    def is_valid_coa_no(coa_no):
        return coa_no.isdigit() and len(coa_no) > 4 and "-" not in coa_no

    try:
        response = clientGpt.chat.completions.create(
            model="gpt-4.1-mini",
            messages=[
                {
                    "role": "system",
                    "content": "You are a senior Accurate accountant. Only return a valid COA account number. No explanations.",
                },
                {"role": "user", "content": prompt},
            ],
            temperature=0.05,
            max_tokens=20,
            top_p=0.1,
        )

        suggested_account = (
            response.choices[0]
            .message.content.strip()
            .replace('"', "")
            .replace("'", "")
            .replace("Account Number:", "")
            .strip()
        )

        available_nos = [coa.get("no") for coa in filtered_coa]
        valid_available_nos = [no for no in available_nos if is_valid_coa_no(no)]

        if suggested_account in valid_available_nos:
            return suggested_account

        for no in valid_available_nos:
            if suggested_account in no or no in suggested_account:
                return no

        if item_type == "INVENTORY" and field_purpose in [
            "inventoryGlAccountNo",
            "goodTransitGlAccountNo",
        ]:
            keywords = ["persediaan", "inventory", "stock", "barang"]
            for coa in filtered_coa:
                coa_name = coa.get("name", "").lower()
                coa_no = coa.get("no")
                if any(k in coa_name for k in keywords) and is_valid_coa_no(coa_no):
                    if (
                        field_purpose == "goodTransitGlAccountNo"
                        and existing_accounts
                        and coa_no != existing_accounts.get("inventoryGlAccountNo")
                    ):
                        return coa_no
                    elif field_purpose != "goodTransitGlAccountNo":
                        return coa_no

        if valid_available_nos:
            print("CHOOSEN COA FOR CREATE ITEM (VALIDATED):", valid_available_nos[0])
            return valid_available_nos[0]
        elif available_nos:
            print("CHOOSEN COA FOR CREATE ITEM (NON-STRICT):", available_nos[0])
            return available_nos[0]

        return None

    except Exception as e:
        print(f"Error with ChatGPT COA suggestion: {e}")
        for coa in filtered_coa:
            coa_name = coa.get("name", "").lower()
            coa_no = coa.get("no")
            if any(
                k in coa_name for k in ["persediaan", "inventory", "stock", "barang"]
            ) and is_valid_coa_no(coa_no):
                return coa_no

        return filtered_coa[0].get("no") if filtered_coa else None


def extract_item_type_with_chatgpt(pdf_text, firm_name: str = "", firm_desc: str = ""):
    """Use ChatGPT to extract item type classification from PDF text"""
    # Truncate text if too long to avoid token limits
    if len(pdf_text) > 8000:
        pdf_text = pdf_text[:8000] + "..."

    prompt = f"""
    You're a senior accountant and inventory management expert with deep understanding of business operations and item classification.
    Your company name is {firm_name}
    and your company description is:
    ```
        {firm_desc}
    ```

    Analyze the following invoice/document text and determine the appropriate item_type classification for each item mentioned.
    
    CONTEXT UNDERSTANDING:
    {firm_desc}. Consider this business context when classifying items.
    
    ENHANCED CRITICAL RULES FOR item_type classification:
    
    1. INVENTORY: 
       - Physical goods purchased specifically for RESALE/SELLING purposes
       - Items that will be sold to customers as primary business products
       - Stock items that generate direct revenue through sales
       - Examples for electronics company: laptops, computers, smartphones, tablets, software licenses (for resale), electronic components, peripherals, accessories
       - Key indicator: "Will this item be sold to customers as our main business?"
    
    2. NON_INVENTORY:
       - Items purchased for INTERNAL USE and operational purposes
       - Supplies, materials, and equipment used to run the business but not sold
       - Office supplies, consumables, maintenance items
       - Examples: office laptops (for staff use), printer paper, cleaning supplies, promotional materials, office furniture
       - Key indicator: "Is this item used internally to operate the business?"
    
    3. SERVICE:
       - Intangible services rendered or received
       - Professional services, consulting, labor, maintenance contracts
       - Examples: IT consulting, software development services, technical support, installation services, training services
       - Key indicator: "Is this a service rather than a physical product?"
    
    4. GROUP:
       - Bundle packages containing multiple items/services sold together
       - Composite products with multiple components
       - Examples: "Complete PC Setup Package", "Software Bundle with Support", "Hardware + Installation Package"
       - Key indicator: "Is this a bundled offering of multiple items/services?"
    
    BUSINESS CONTEXT ANALYSIS:
    - Consider the company's primary business (electronics hardware/software)
    - Analyze the purpose: Is the item for resale or internal use?
    - Look for quantity indicators (bulk purchases often indicate inventory)
    - Consider the vendor/supplier type
    - Examine item descriptions for clues about intended use
    
    DECISION FRAMEWORK:
    1. First determine: Is this a physical item or service?
    2. If physical: Is it for resale (INVENTORY) or internal use (NON_INVENTORY)?
    3. If service: Classify as SERVICE
    4. If bundled offering: Classify as GROUP
    
    Please analyze the text and return ONLY the item_type classification as a single word response:
    - "INVENTORY" 
    - "NON_INVENTORY"
    - "SERVICE" 
    - "GROUP"
    
    If multiple items are present, return the most appropriate classification for the primary/main item, or return "GROUP" if it's clearly a bundle.
    
    Text to analyze:
    {pdf_text}

    IMPORTANT: Consider the business context of {firm_name} when making your classification decision.
    
    Return ONLY one of these four words: INVENTORY, NON_INVENTORY, SERVICE, or GROUP
    """

    try:
        response = client.chat.completions.create(
            model="gpt-4.1-mini",
            messages=[
                {
                    "role": "system",
                    "content": "You are an expert accountant and inventory management specialist. You must analyze business documents to classify items correctly based on their intended use and business context. Always return only one word: INVENTORY, NON_INVENTORY, SERVICE, or GROUP.",
                },
                {"role": "user", "content": prompt},
            ],
            temperature=0.1,
            max_tokens=50,  # Reduced since we only need one word
        )

        response_content = response.choices[0].message.content.strip().upper()
        print(f"ChatGPT Raw Response: {response_content}")

        # Clean up response and validate
        valid_types = ["INVENTORY", "NON_INVENTORY", "SERVICE", "GROUP"]

        # Extract the classification from response
        for valid_type in valid_types:
            if valid_type in response_content:
                return valid_type

        # If no valid type found, default to NON_INVENTORY
        print(
            f"Warning: Could not determine valid item_type from response: {response_content}"
        )
        return "NON_INVENTORY"

    except Exception as e:
        print(f"Error with ChatGPT item type extraction: {e}")
        # Return default fallback
        return "NON_INVENTORY"


import json

import requests

# Make sure you import or define these:
# - get_accurate_session_id()
# - search_item_in_accurate(item_no)
# - generate_customer_code(prefix)
# - suggest_coa_account_with_chatgpt()


# def create_item_in_accurate(
#     item_data,
#     firm_name,
#     firm_desc,
#     use_ppn: bool = False,
#     company_id: int | None = None,
# ):
#     """Create a new item in Accurate system with proper COA mapping"""
#     session_response, status = get_accurate_session_id(company_id=company_id)
#     if status != 200:
#         print("❌ Failed to get Accurate session")
#         return None

#     access_token = session_response.get("access_token")
#     session_id = session_response.get("session")
#     host = session_response.get("host")

#     headers = {
#         "Authorization": f"Bearer {access_token}",
#         "X-Session-ID": session_id,
#         "Content-Type": "application/json",
#     }

#     item_name = item_data.get("item_name", "")
#     item_no = item_data.get("item_no", "")
#     item_description = item_data.get("item_desc", "")
#     item_type = item_data.get("item_type", "NON_INVENTORY").upper()

#     # Fallback for invalid item_no
#     if item_no.lower() in ["", "none", "null", "nan"]:
#         while True:
#             item_no = generate_customer_code(prefix="I.")
#             if not search_item_in_accurate(item_no, company_id):
#                 break

#     else:
#         # If item_no exists, check if it's already registered
#         if search_item_in_accurate(item_no, company_id):
#             while True:
#                 item_no = generate_customer_code(prefix="I.")
#                 if not search_item_in_accurate(item_no, company_id):
#                     break

#     payload = {
#         "itemType": item_type,
#         "no": item_no,
#         "name": item_name,
#         # "unBilledGlAccountNo": "210203",  # Default
#     }

#     if use_ppn:
#         payload["usePpn"] = True

#     # print(
#     #     f"✅ Creating item '{item_name}' of type '{item_type}' with item_no '{item_no}'"
#     # )
#     # print(f"🧾 Required COA fields: {itemTypeCOAFields.get(item_type, [])}")

#     # required_fields = itemTypeCOAFields.get(item_type, [])
#     # assigned_accounts = {}
#     # print("Line 909")

#     # for field_name in required_fields:
#     #     print("Line 912")
#     #     account_key = fieldToAccountTypeMapping.get(field_name)
#     #     if not account_key:
#     #         payload[field_name] = ""
#     #         continue

#     #     print("Line 918")
#     #     account_type = (
#     #         inventoryMapAccountType
#     #         if item_type == "INVENTORY"
#     #         else nonInventoryMapAccountType
#     #     ).get(account_key)

#     #     print("Line 923")
#     #     if not account_type:
#     #         payload[field_name] = ""
#     #         continue

#     #     print("Line 928")
#     #     print(field_name, "WITH ACCOUNT TYPE : ", account_type)
#     #     coa_accounts = get_coa_by_account_type(account_type, access_token, session_id)

#     #     print("Line 931")
#     #     if not coa_accounts:
#     #         payload[field_name] = ""
#     #         continue

#     #     print("Line 936")
#     #     suggested_account = suggest_coa_account_with_chatgpt(
#     #         item_name=item_name,
#     #         item_description=item_description,
#     #         available_coa=coa_accounts,
#     #         field_purpose=field_name,
#     #         item_type=item_type,
#     #         existing_accounts=assigned_accounts,
#     #         firm_name=firm_name,
#     #         firm_desc=firm_desc,
#     #     )

#     #     print("Line 948")
#     #     if suggested_account:
#     #         payload[field_name] = suggested_account
#     #         assigned_accounts[field_name] = suggested_account
#     #     else:
#     #         fallback = coa_accounts[0].get("no", "")
#     #         payload[field_name] = fallback
#     #         assigned_accounts[field_name] = fallback

#     # print("Line 957")
#     # # Special logic for INVENTORY: prevent inventory == transit
#     # if item_type == "INVENTORY":
#     #     inventory_acc = payload.get("inventoryGlAccountNo", "")
#     #     transit_acc = payload.get("goodTransitGlAccountNo", "")
#     #     if transit_acc == inventory_acc and inventory_acc:
#     #         print(
#     #             "⚠️ Inventory and transit accounts are the same, trying to find a different transit account..."
#     #         )
#     #         coa_accounts = get_coa_by_account_type(
#     #             "ACCOUNT_RECEIVABLE", access_token, session_id
#     #         )
#     #         for coa in coa_accounts:
#     #             if coa.get("no") != inventory_acc:
#     #                 payload["goodTransitGlAccountNo"] = coa.get("no")
#     #                 break

#     # print("Line 970")
#     # # Ensure all optional fields are filled
#     # for optional in [
#     #     "salesGlAccountNo",
#     #     "purchaseRetGlAccountNo",
#     #     "cogsGlAccountNo",
#     #     "goodTransitGlAccountNo",
#     #     "inventoryGlAccountNo",
#     #     "salesDiscountGlAccountNo",
#     #     "salesRetGlAccountNo",
#     # ]:
#     #     if optional not in payload:
#     #         payload[optional] = ""

#     # print("Line 984")
#     # print(f"📦 Final payload:\n{json.dumps(payload, indent=2)}")

#     url = f"{host}/accurate/api/item/save.do"
#     try:
#         print("[PAYLOAD]:", payload)
#         response = requests.post(url, headers=headers, json=payload)
#         print(f"📨 Accurate response: {response.status_code} - {response.text}")
#         if response.status_code == 200:
#             data = response.json()
#             if data.get("s"):
#                 return data.get("r", {}).get("no")
#             else:
#                 print("❌ Validation Error:", data.get("validationError", []))
#         return None
#     except Exception as e:
#         print(f"❌ Exception creating item: {e}")
#         return None


def create_item_in_accurate(
    item_data,
    firm_name: str,
    firm_desc: str,
    use_ppn: bool = False,
    company_id: int | None = None,
):
    """Create a new item in Accurate system with proper COA mapping."""

    session_response, status = get_accurate_session_id(company_id=company_id)
    if status != 200:
        return None

    access_token = session_response.get("access_token")
    session_id = session_response.get("session")
    host = session_response.get("host")

    headers = {
        "Authorization": f"Bearer {access_token}",
        "X-Session-ID": session_id,
        "Content-Type": "application/json",
    }

    item_name = item_data.get("item_name", "")
    item_no = item_data.get("item_no", "")
    item_type = item_data.get("item_type", "NON_INVENTORY").upper()

    print(f"Creating item: {item_name} (Type: {item_type})")

    # Generate unique item number if blank or already exists
    temp_loop = True
    if not item_no or item_no.lower() in {"none", "null", "nan"}:
        while temp_loop:
            item_no = generate_customer_code(prefix="I.")
            if not search_item_in_accurate(item_no, company_id):
                temp_loop = False
    else:
        if search_item_in_accurate(item_no, company_id):
            while temp_loop:
                item_no = generate_customer_code(prefix="I.")
                if not search_item_in_accurate(item_no, company_id):
                    temp_loop = False

    payload = {"itemType": item_type, "no": item_no, "name": item_name}
    if use_ppn:
        payload["usePpn"] = True

    url = f"{host}/accurate/api/item/save.do"

    try:
        response = requests.post(url, headers=headers, json=payload)
        print(f"Item creation response: {response.status_code} - {response.text}")

        if response.status_code == 200:
            data = response.json()
            if data.get("s"):
                return data.get("r", {}).get("no")
            else:
                errors = data.get("validationError", [])
                print(f"Validation errors: {errors}")
        return None
    except Exception as e:
        print(f"Error creating item: {e}")
        return None


def search_vendor_in_accurate(vendor_name, company_id: int | None = None):
    """Search for an item in Accurate system"""

    vendor_name = vendor_name.strip()

    session_response, status = get_accurate_session_id(company_id=company_id)
    if status != 200:
        return None

    access_token = session_response.get("access_token")
    session_id = session_response.get("session")
    host = session_response.get("host")

    headers = {"Authorization": f"Bearer {access_token}", "X-Session-ID": session_id}

    url = f"{host}/accurate/api/vendor/list.do?fields=id,name,vendorNo&filter.keywords.op=EQUAL&filter.keywords.val={vendor_name}"

    try:
        response = requests.get(url, headers=headers)
        if response.status_code == 200:
            data = response.json()
            if data.get("s") and data.get("d") and len(data["d"]) > 0:
                print("[SEARCH VENDOR]:", data)
                return data["d"][0]["vendorNo"]  # Return vendor number
        return None
    except Exception as e:
        print(f"Error searching item: {e}")
        return None


def create_vendor_in_accurate(vendor_data, timestamp, company_id: int | None = None):
    """Create a new item in Accurate system with proper COA mapping"""

    # Format ke dd/mm/yyyy
    formatted_date = timestamp.strftime("%d/%m/%Y")

    session_response, status = get_accurate_session_id(company_id=company_id)
    if status != 200:
        return None

    access_token = session_response.get("access_token")
    session_id = session_response.get("session")
    host = session_response.get("host")

    headers = {
        "Authorization": f"Bearer {access_token}",
        "X-Session-ID": session_id,
        "Content-Type": "application/json",
    }

    vendor_name = vendor_data.get("name", "")
    vendor_no = vendor_data.get("vendor_id", "")

    # Initialize payload with basic info
    temp_loop = True
    if (
        vendor_no == ""
        or vendor_no == None
        or vendor_no.lower() == "none"
        or vendor_no.lower() == "null"
        or vendor_no.lower() == "nan"
    ):
        while temp_loop:
            vendor_no = generate_customer_code(prefix="V.")
            result_search = search_vendor_in_accurate(vendor_no, company_id)
            if result_search != None:
                continue
            else:
                temp_loop = False

        payload = {
            "name": vendor_name,
            "transDate": formatted_date,
            "vendorNo": vendor_no,
        }
    else:
        result_search = search_vendor_in_accurate(vendor_no, company_id)
        if result_search != None:

            while temp_loop:
                vendor_no = generate_customer_code(prefix="V.")
                result_search = search_vendor_in_accurate(vendor_no, company_id)
                if result_search != None:
                    continue
                else:
                    temp_loop = False
        else:
            pass

        payload = {
            "name": vendor_name,
            "transDate": formatted_date,
            "vendorNo": vendor_no,
        }

    url = f"{host}/accurate/api/vendor/save.do"

    try:
        response = requests.post(url, headers=headers, json=payload)

        if response.status_code == 200:
            data = response.json()
            if data.get("s"):  # Success
                return data.get("r", {}).get("vendorNo")  # Return new vendor number
            else:
                # Print validation errors for debugging
                errors = data.get("validationError", [])
                print(f"Validation errors: {errors}")
        return None
    except Exception as e:
        return None


def search_customer_in_accurate(customer_name, company_id: int | None = None):
    """Search for an item in Accurate system"""

    customer_name = customer_name.strip()

    session_response, status = get_accurate_session_id(company_id=company_id)
    if status != 200:
        return None

    access_token = session_response.get("access_token")
    session_id = session_response.get("session")
    host = session_response.get("host")

    headers = {"Authorization": f"Bearer {access_token}", "X-Session-ID": session_id}

    url = f"{host}/accurate/api/customer/list.do?fields=id,name,customerNo&filter.keywords.op=EQUAL&filter.keywords.val={customer_name}"

    try:
        response = requests.get(url, headers=headers)
        if response.status_code == 200:
            data = response.json()
            if data.get("s") and data.get("d") and len(data["d"]) > 0:
                print("[SEARCH CUSTOMER]:", data)
                return data["d"][0]["customerNo"]  # Return customer number
        return None
    except Exception as e:
        print(f"Error searching item: {e}")
        return None


def create_customer_in_accurate(
    customer_data, timestamp, company_id: int | None = None
):
    """Create a new item in Accurate system with proper COA mapping"""

    # Format ke dd/mm/yyyy
    formatted_date = timestamp.strftime("%d/%m/%Y")

    session_response, status = get_accurate_session_id(company_id=company_id)
    if status != 200:
        return None

    access_token = session_response.get("access_token")
    session_id = session_response.get("session")
    host = session_response.get("host")

    headers = {
        "Authorization": f"Bearer {access_token}",
        "X-Session-ID": session_id,
        "Content-Type": "application/json",
    }

    customer_name = customer_data.get("name", "")
    customer_no = customer_data.get("client_id", "")

    # Initialize payload with basic info
    temp_loop = True
    if (
        customer_no == ""
        or customer_no == None
        or customer_no.lower() == "none"
        or customer_no.lower() == "null"
        or customer_no.lower() == "nan"
    ):
        while temp_loop:
            customer_no = generate_customer_code(prefix="C.")
            result_search = search_customer_in_accurate(customer_no, company_id)
            if result_search != None:
                continue
            else:
                temp_loop = False

        payload = {
            "name": customer_name,
            "transDate": formatted_date,
            "customerNo": customer_no,
        }
    else:
        result_search = search_customer_in_accurate(customer_no, company_id)
        if result_search != None:

            while temp_loop:
                customer_no = generate_customer_code(prefix="C.")
                result_search = search_customer_in_accurate(customer_no, company_id)
                if result_search != None:
                    continue
                else:
                    temp_loop = False
        else:
            pass

        payload = {
            "name": customer_name,
            "transDate": formatted_date,
            "customerNo": customer_no,
        }

    url = f"{host}/accurate/api/customer/save.do"

    try:
        response = requests.post(url, headers=headers, json=payload)

        if response.status_code == 200:
            data = response.json()
            if data.get("s"):  # Success
                return data.get("r", {}).get("customerNo")  # Return new vendor number
            else:
                # Print validation errors for debugging
                errors = data.get("validationError", [])
                print(f"Validation errors: {errors}")
        return None
    except Exception as e:
        return None


def fetch_coa_bank_list(company_id: int | None = None):
    try:
        session_response, status = get_accurate_session_id(company_id=company_id)
        access_token = session_response.get("access_token")
        session_id = session_response.get("session")
        host = session_response.get("host")

        url = f"{host}/accurate/api/glaccount/list.do?fields=name%2Cno&accountType=CASH_BANK&sp.pageSize=1000"
        headers = {
            "Authorization": f"Bearer {access_token}",
            "X-Session-ID": session_id,
        }

        response = requests.post(url, headers=headers)
        if response.status_code == 200 and response.json().get("s"):
            return response.json()["d"]
        else:
            raise Exception(f"Failed to fetch COA list: {response.text}")
    except Exception as e:
        return []


def create_new_coa_bank(name: str, number: int, company_id: int | None = None):
    session_response, status = get_accurate_session_id(company_id=company_id)
    access_token = session_response.get("access_token")
    session_id = session_response.get("session")
    host = session_response.get("host")

    url = f"{host}/accurate/api/glaccount/save.do"
    headers = {
        "Authorization": f"Bearer {access_token}",
        "X-Session-ID": session_id,
        "Content-Type": "application/json",
    }

    payload = {
        "accountType": "CASH_BANK",
        "asOf": datetime.today().strftime("%d/%m/%Y"),
        "currencyCode": "IDR",
        "name": name,
        "no": number,
    }

    response = requests.post(url, headers=headers, json=payload)
    if response.status_code == 200 and response.json().get("s"):
        print(f"Created COA: {name} ({number})")
        return True
    else:
        print(f"Failed to create COA {name}: {response.text}")
        return False


def fetch_coa_other_deposit(company_id: int | None = None):
    try:
        session_response, status = get_accurate_session_id(company_id=company_id)
        access_token = session_response.get("access_token")
        session_id = session_response.get("session")
        host = session_response.get("host")

        url = f"{host}/accurate/api/glaccount/list.do?fields=name,no&sp.pageSize=1000&filter.accountType.val[0]=REVENUE&filter.accountType.op=EQUAL&filter.accountType.val[1]=OTHER_INCOME"
        headers = {
            "Authorization": f"Bearer {access_token}",
            "X-Session-ID": session_id,
        }

        response = requests.post(url, headers=headers)
        print(response.json())
        if response.status_code == 200 and response.json().get("s"):
            return response.json()["d"]
        else:
            raise Exception(f"Failed to fetch COA list: {response.text}")
    except Exception as e:
        return []


def fetch_coa_other_payment(company_id: int | None = None):
    try:
        session_response, status = get_accurate_session_id(company_id=company_id)
        access_token = session_response.get("access_token")
        session_id = session_response.get("session")
        host = session_response.get("host")

        url = f"{host}/accurate/api/glaccount/list.do?fields=name,no&sp.pageSize=1000&filter.accountType.val[0]=EXPENSE&filter.accountType.op=EQUAL&filter.accountType.val[1]=OTHER_EXPENSE"
        headers = {
            "Authorization": f"Bearer {access_token}",
            "X-Session-ID": session_id,
        }

        response = requests.post(url, headers=headers)
        print(response.json())
        if response.status_code == 200 and response.json().get("s"):
            return response.json()["d"]
        else:
            raise Exception(f"Failed to fetch COA list: {response.text}")
    except Exception as e:
        return []


def detect_bank_name_with_gpt(filename: str):
    messages = [
        {
            "role": "system",
            "content": "You are a smart assistant that extracts bank names from filenames. Only return the name of the bank (e.g., 'BCA', 'Mandiri', 'BJB'). No explanations.",
        },
        {
            "role": "user",
            "content": f"""What is the bank name in this filename:
"{filename}"
Only return the **bank name**, for example: `BCA` or `BRI`. If unknown, just return: `BANK TIDAK DIKETAHUI`. if the file name is contain name bank like 'Bank Maluku' Please return 'Bank Maluku'""",
        },
    ]

    response = clientGpt.chat.completions.create(
        model="gpt-4o-mini", messages=messages, temperature=0
    )
    return response.choices[0].message.content.strip().upper()


def select_coa_bank_number(filename: str, invoice_type: str, coa_list):
    existing_names = [item["name"].lower() for item in coa_list]
    existing_numbers = [int(item["no"]) for item in coa_list if item["no"].isdigit()]

    # 💡 Use GPT to detect bank name from filename
    bank_name = detect_bank_name_with_gpt(filename)
    if not bank_name:
        bank_name = "BANK TIDAK DIKETAHUI"

    coa_name = bank_name.strip().upper()
    coa_exists = coa_name.lower() in existing_names
    max_number = max(existing_numbers or [110100]) + 1

    if not coa_exists:
        create_new_coa_bank(coa_name, max_number)
        coa_list.append({"name": coa_name, "no": str(max_number)})
        coa_number = str(max_number)
    else:
        coa_number = next(
            item["no"] for item in coa_list if item["name"].lower() == coa_name.lower()
        )

    return coa_number


def select_coa_by_description(description: str, coa_list):
    """
    Use OpenAI to select the right COA number based on description.
    This works for 'other payment' or 'other deposit' transaction types.
    """
    coa_items = [f"{item['name']} ({item['no']})" for item in coa_list]

    messages = [
        {
            "role": "system",
            "content": "You are an expert accountant AI that selects the correct COA number based on a transaction description.",
        },
        {
            "role": "user",
            "content": f"""
Here is the list of COA accounts:
{coa_items}

Given the transaction description: "{description}"

Please pick the **most relevant** COA based on the description.
- Only return the COA number like this: `600004`
- Do not explain.
""",
        },
    ]

    response = clientGpt.chat.completions.create(
        model="gpt-4o-mini", messages=messages, temperature=0
    )

    return response.choices[0].message.content.strip()


def get_headers(company_id: int | None = None):
    session_response, status = get_accurate_session_id(company_id=company_id)
    access_token = session_response.get("access_token")
    session_id = session_response.get("session")
    """Get headers for API requests"""
    return {
        "Authorization": f"Bearer {access_token}",
        "X-Session-ID": session_id,
        "Content-Type": "application/json",
    }


def get_current_date():
    """Get current date in DD/MM/YYYY format"""
    return datetime.now().strftime("%d/%m/%Y")


# -------------------- Purchase Payment ----------------------------


def search_purchase_invoice(invoice_number, company_id: int | None = None):
    """
    Search purchase invoice detail by invoice number

    Args:
        invoice_number (str): Invoice number to search

    Returns:
        dict: Invoice details or None if not found
    """
    session_response, status = get_accurate_session_id(company_id=company_id)
    host = session_response.get("host")

    url = f"{host}/accurate/api/purchase-invoice/detail.do?number={invoice_number}"
    params = {"number": invoice_number}
    print(params, "PARAMS")
    headers = get_headers(company_id)

    try:
        response = requests.get(url, headers=headers)
        response.raise_for_status()

        data = response.json()

        if data.get("s") and data.get("d"):
            return data["d"]
        else:
            print(f"Invoice not found or API returned error: {data}")
            return None

    except requests.exceptions.RequestException as e:
        print(f"Error fetching invoice details: {e}")
        return None
    except json.JSONDecodeError as e:
        print(f"Error parsing JSON response: {e}")
        return None


def create_purchase_payment(
    invoice_data, invoice_number, bankNo, company_id: int | None = None
):
    """
    Create purchase payment based on invoice data

    Args:
        invoice_data (dict): Invoice details from search
        invoice_number (str): Invoice number

    Returns:
        dict: Payment creation result
    """
    session_response, status = get_accurate_session_id(company_id=company_id)
    host = session_response.get("host")

    url = f"{host}/accurate/api/purchase-payment/save.do"
    headers = get_headers(company_id)

    # Extract required data from invoice
    purchase_amount = invoice_data.get("totalAmount", 0)
    vendor_no = invoice_data.get("vendor", {}).get("vendorNo", "")

    # Prepare payment data
    payment_data = {
        "bankNo": bankNo,  # Static bank account
        "chequeAmount": str(purchase_amount),
        "detailInvoice": [
            {"invoiceNo": invoice_number, "paymentAmount": str(purchase_amount)}
        ],
        "transDate": get_current_date(),
        "vendorNo": vendor_no,
    }
    print(payment_data)

    try:
        response = requests.post(url, headers=headers, json=payment_data)
        response.raise_for_status()

        return response.json()

    except requests.exceptions.RequestException as e:
        print(f"Error creating payment: {e}")
        return None
    except json.JSONDecodeError as e:
        print(f"Error parsing JSON response: {e}")
        return None


def process_purchase_payment(invoice_number, bankNo, company_id: int | None = None):
    """
    Main function to process purchase payment

    Args:
        invoice_number (str): Invoice number to process

    Returns:
        dict: Processing result
    """
    # Step 1: Search for invoice details
    print(f"Searching for invoice: {invoice_number}")
    invoice_data = search_purchase_invoice(invoice_number, company_id)

    if not invoice_data:
        return {"success": False, "message": f"Invoice {invoice_number} not found"}

    # Step 2: Create payment
    print(f"Creating payment for invoice: {invoice_number}")
    print(f"Amount: {invoice_data.get('purchaseAmount', 0)}")
    print(f"Vendor: {invoice_data.get('vendor', {}).get('vendorNo', '')}")

    payment_result = create_purchase_payment(
        invoice_data, invoice_number, bankNo, company_id
    )

    if payment_result:
        return {
            "success": True,
            "message": f"Payment created successfully for invoice {invoice_number}",
            "data": payment_result,
        }
    else:
        return {
            "success": False,
            "message": f"Failed to create payment for invoice {invoice_number}",
        }


# -------------------- Sales Receipt ----------------------------


def search_sales_receipt(invoice_number, company_id: int | None = None):
    """
    Search purchase invoice detail by invoice number

    Args:
        invoice_number (str): Invoice number to search

    Returns:
        dict: Invoice details or None if not found
    """
    session_response, status = get_accurate_session_id(company_id=company_id)
    host = session_response.get("host")

    url = f"{host}/accurate/api/sales-invoice/detail.do?number={invoice_number}"
    params = {"number": invoice_number}
    print(params, "PARAMS")
    headers = get_headers(company_id)

    try:
        response = requests.get(url, headers=headers)
        response.raise_for_status()

        data = response.json()

        if data.get("s") and data.get("d"):
            return data["d"]
        else:
            print(f"Invoice not found or API returned error: {data}")
            return None

    except requests.exceptions.RequestException as e:
        print(f"Error fetching invoice details: {e}")
        return None
    except json.JSONDecodeError as e:
        print(f"Error parsing JSON response: {e}")
        return None


def create_sales_receipt(
    invoice_data, invoice_number, bankNo, company_id: int | None = None
):
    session_response, status = get_accurate_session_id(company_id=company_id)
    host = session_response.get("host")

    url = f"{host}/accurate/api/sales-receipt/save.do"
    headers = get_headers(company_id)

    # Extract required data from invoice
    sales_amount = invoice_data.get("totalAmount", 0)
    customer_no = invoice_data.get("customer", {}).get("customerNo", "")

    # Prepare payment data
    payment_data = {
        "bankNo": bankNo,  # Static bank account
        "chequeAmount": str(sales_amount),
        "detailInvoice": [
            {"invoiceNo": invoice_number, "paymentAmount": str(sales_amount)}
        ],
        "transDate": get_current_date(),
        "customerNo": customer_no,
    }
    print(payment_data)

    try:
        response = requests.post(url, headers=headers, json=payment_data)
        response.raise_for_status()

        return response.json()

    except requests.exceptions.RequestException as e:
        print(f"Error creating receipt: {e}")
        return None
    except json.JSONDecodeError as e:
        print(f"Error parsing JSON response: {e}")
        return None


def process_sales_receipt(invoice_number, bankNo, company_id: int | None = None):
    """
    Main function to process purchase payment

    Args:
        invoice_number (str): Invoice number to process

    Returns:
        dict: Processing result
    """
    # Step 1: Search for invoice details
    print(f"Searching for invoice: {invoice_number}")
    invoice_data = search_sales_receipt(invoice_number, company_id)

    if not invoice_data:
        return {"success": False, "message": f"Invoice {invoice_number} not found"}

    # Step 2: Create payment
    print(f"Creating receipt for invoice: {invoice_number}")

    receipt_result = create_sales_receipt(
        invoice_data, invoice_number, bankNo, company_id
    )

    if receipt_result:
        return {
            "success": True,
            "message": f"Receipt created successfully for invoice {invoice_number}",
            "data": receipt_result,
        }
    else:
        return {
            "success": False,
            "message": f"Failed to create payment for invoice {invoice_number}",
        }


# -------------------- Other Deposit ----------------------------


def create_other_deposit(amount, purpose, bankNo, coaNo, company_id: int | None = None):
    session_response, status = get_accurate_session_id(company_id=company_id)
    host = session_response.get("host")

    url = f"{host}/accurate/api/other-deposit/save.do"
    headers = get_headers(company_id)

    # Extract required data from invoice

    # Prepare payment data
    payment_data = {
        "bankNo": bankNo,  # Static bank account
        "detailAccount": [
            {"accountNo": coaNo, "amount": str(amount), "expenseName": purpose}
        ],
        "transDate": get_current_date(),
    }
    print(payment_data)

    try:
        response = requests.post(url, headers=headers, json=payment_data)
        response.raise_for_status()

        return response.json()

    except requests.exceptions.RequestException as e:
        print(f"Error creating other deposit: {e}")
        return None
    except json.JSONDecodeError as e:
        print(f"Error parsing JSON response: {e}")
        return None


def process_other_deposit(
    amount, purpose, bankNo, coaNo, company_id: int | None = None
):
    """
    Main function to process purchase payment

    Args:
        invoice_number (str): Invoice number to process

    Returns:
        dict: Processing result
    """
    print("Process other deposit")

    receipt_result = create_other_deposit(amount, purpose, bankNo, coaNo, company_id)

    if receipt_result:
        return {
            "success": True,
            "message": f"Other Deposit created successfully for purpose {purpose}",
            "data": receipt_result,
        }
    else:
        return {
            "success": False,
            "message": f"Failed to create other deposit for purpose {purpose}",
        }


# -------------------- Other Payment ----------------------------


def create_other_payment(amount, purpose, bankNo, coaNo, company_id: int | None = None):
    session_response, status = get_accurate_session_id(company_id=company_id)
    host = session_response.get("host")

    url = f"{host}/accurate/api/other-payment/save.do"
    headers = get_headers(company_id)

    # Extract required data from invoice

    # Prepare payment data
    payment_data = {
        "bankNo": bankNo,  # Static bank account
        "detailAccount": [
            {"accountNo": coaNo, "amount": str(amount), "expenseName": purpose}
        ],
        "transDate": get_current_date(),
    }
    print(payment_data)

    try:
        response = requests.post(url, headers=headers, json=payment_data)
        response.raise_for_status()

        return response.json()

    except requests.exceptions.RequestException as e:
        print(f"Error creating other payment: {e}")
        return None
    except json.JSONDecodeError as e:
        print(f"Error parsing JSON response: {e}")
        return None


def process_other_payment(
    amount, purpose, bankNo, coaNo, company_id: int | None = None
):
    """
    Main function to process purchase payment

    Args:
        invoice_number (str): Invoice number to process

    Returns:
        dict: Processing result
    """
    print("Process other payment")

    receipt_result = create_other_payment(amount, purpose, bankNo, coaNo, company_id)

    if receipt_result:
        return {
            "success": True,
            "message": f"Other payment created successfully for purpose {purpose}",
            "data": receipt_result,
        }
    else:
        return {
            "success": False,
            "message": f"Failed to create other payment for purpose {purpose}",
        }


# ------------------------- PPh 23 ------------------------------
def get_existing_pph_coa(company_id: int | None = None):
    session_response, status = get_accurate_session_id(company_id=company_id)
    host = session_response.get("host")

    headers = get_headers(company_id)

    url = f"{host}/accurate/api/glaccount/list.do"
    params = {
        "fields": "name,no",
        "sp.pageSize": 1000,
        "filter.accountType.val[0]": "EXPENSE",
        "filter.accountType.op": "EQUAL",
        "filter.keywords.val[0]": "PPh",
        "filter.keywords.op": "CONTAIN",
    }
    response = requests.get(url, headers=headers, params=params)
    return response.json()["d"]


def get_highest_expense_no(company_id: int | None = None):
    session_response, status = get_accurate_session_id(company_id=company_id)
    host = session_response.get("host")

    headers = get_headers(company_id)

    url = f"{host}/accurate/api/glaccount/list.do"
    params = {
        "fields": "name,no",
        "sp.pageSize": 1000,
        "filter.accountType.val[0]": "EXPENSE",
        "filter.accountType.op": "EQUAL",
    }
    response = requests.get(url, headers=headers, params=params)
    accounts = response.json()["d"]

    max_no = max([int(acc["no"]) for acc in accounts if acc["no"].isdigit()])
    return max_no


def create_pph_account(name, number, company_id: int | None = None):
    session_response, status = get_accurate_session_id(company_id=company_id)
    host = session_response.get("host")
    headers = get_headers(company_id)

    today_str = datetime.today().strftime("%d/%m/%Y")

    url = f"{host}/accurate/api/glaccount/save.do"
    payload = {
        "accountType": "EXPENSE",
        "asOf": today_str,
        "currencyCode": "IDR",
        "name": name,
        "no": number,
    }

    print("[CREATE PAYLOAD]", payload)
    response = requests.post(url, headers=headers, json=payload)
    return response.json()


def ensure_pph_accounts(company_id: int | None = None):
    existing = get_existing_pph_coa(company_id)
    names = [item["name"] for item in existing]

    pphPembelian = next(
        (item for item in existing if item["name"] == "PPh 23 Pembelian"), None
    )
    pphPenjualan = next(
        (item for item in existing if item["name"] == "PPh 23 Penjualan"), None
    )

    print(f"Masuk ----------{pphPembelian}, {pphPenjualan}")

    to_create = []
    if not pphPembelian:
        to_create.append("PPh 23 Pembelian")
    if not pphPenjualan:
        to_create.append("PPh 23 Penjualan")

    if to_create:
        max_no = get_highest_expense_no(company_id)
        for i, name in enumerate(to_create):
            new_no = max_no + i + 1
            result = create_pph_account(name, new_no, company_id)
            print(f"Created {name} with no {new_no}: {result}")

            if name == "PPh 23 Pembelian":
                pphPembelian = {"name": name, "no": str(new_no)}
            elif name == "PPh 23 Penjualan":
                pphPenjualan = {"name": name, "no": str(new_no)}
    else:
        print("All required PPh 23 accounts already exist.")

    print("Before return")

    return pphPembelian, pphPenjualan


# -------------------- Other Expenses -----------------------
def get_other_expense_coas(company_id: int | None = None):
    session_response, status = get_accurate_session_id(company_id=company_id)
    host = session_response.get("host")

    headers = get_headers(company_id)

    url = f"{host}/accurate/api/glaccount/list.do"
    params = {
        "fields": "name,no",
        "sp.pageSize": 1000,
        "filter.accountType.val[1]": "OTHER_EXPENSE",
        "filter.accountType.op": "EQUAL",
    }
    response = requests.get(url, headers=headers, params=params)
    return response.json()["d"]


def search_coa_by_name(name, company_id: int | None = None):
    session_response, status = get_accurate_session_id(company_id=company_id)
    host = session_response.get("host")

    headers = get_headers(company_id)

    url = f"{host}/accurate/api/glaccount/list.do"
    params = {
        "fields": "name,no",
        "sp.pageSize": 1000,
        "filter.accountType.val[1]": "OTHER_EXPENSE",
        "filter.accountType.op": "EQUAL",
        "filter.keywords.val[0]": name,
        "filter.keywords.op": "CONTAIN",
    }
    response = requests.get(url, headers=headers, params=params)
    return response.json()["d"]


def create_other_expense_coa(name, number, company_id: int | None = None):
    session_response, status = get_accurate_session_id(company_id=company_id)
    host = session_response.get("host")
    headers = get_headers(company_id)

    today_str = datetime.today().strftime("%d/%m/%Y")

    url = f"{host}/accurate/api/glaccount/save.do"
    payload = {
        "accountType": "OTHER_EXPENSE",
        "asOf": today_str,
        "currencyCode": "IDR",
        "name": name,
        "no": number,
    }

    print("[CREATE PAYLOAD]", payload)
    response = requests.post(url, headers=headers, json=payload)
    return response.json()


def ensure_other_cost_coas(base_name, company_id: int | None = None):
    # Define both postfix names
    pembelian_name = f"{base_name} Pembelian"
    penjualan_name = f"{base_name} Penjualan"

    pembelianCOA = next(
        (
            c
            for c in search_coa_by_name(pembelian_name, company_id)
            if c["name"].lower() == pembelian_name.lower()
        ),
        None,
    )
    penjualanCOA = next(
        (
            c
            for c in search_coa_by_name(penjualan_name, company_id)
            if c["name"].lower() == penjualan_name.lower()
        ),
        None,
    )

    all_other_expense_coas = get_other_expense_coas(company_id)
    max_no = max([int(c["no"]) for c in all_other_expense_coas if c["no"].isdigit()])

    if not pembelianCOA:
        max_no += 1
        result = create_other_expense_coa(pembelian_name, max_no, company_id)
        if result.get("s"):
            print(f"Created COA: {pembelian_name} with no {max_no}")
            pembelianCOA = {"name": pembelian_name, "no": str(max_no)}
        else:
            print(f"Failed to create {pembelian_name}: {result}")

    if not penjualanCOA:
        max_no += 1
        result = create_other_expense_coa(penjualan_name, max_no, company_id)
        if result.get("s"):
            print(f"Created COA: {penjualan_name} with no {max_no}")
            penjualanCOA = {"name": penjualan_name, "no": str(max_no)}
        else:
            print(f"Failed to create {penjualan_name}: {result}")

    pembelianCOANumber = pembelianCOA["no"] if pembelianCOA else None
    penjualanCOANumber = penjualanCOA["no"] if penjualanCOA else None

    return pembelianCOANumber, penjualanCOANumber


# --------------------  New Code -----------------------
def get_all_expense_coas(company_id: int | None = None):
    session_response, status = get_accurate_session_id(company_id=company_id)
    host = session_response.get("host")
    headers = get_headers(company_id)

    url = f"{host}/accurate/api/glaccount/list.do"
    params = {
        "fields": "name,no,accountType",
        "sp.pageSize": 1000,
        "filter.accountType.op": "EQUAL",
        "filter.accountType.val[0]": "EXPENSE",
        "filter.accountType.val[1]": "OTHER_EXPENSE",
    }
    response = requests.get(url, headers=headers, params=params)
    return response.json()["d"]


def ask_gpt(prompt):
    response = clientGpt.chat.completions.create(
        model="gpt-4o-mini",
        messages=[
            {"role": "system", "content": "You are a helpful assistant."},
            {"role": "user", "content": prompt},
        ],
        temperature=0,
    )

    return response.choices[0].message.content.strip()


def find_or_create_related_coa_with_gpt(
    coa_list, expense_name, context_type, company_id: int | None = None
):
    import json

    # First, check if exact name already exists
    exact_match = next(
        (c for c in coa_list if c["name"].lower() == expense_name.lower()), None
    )
    if exact_match:
        print(f"[EXACT MATCH FOUND] {expense_name} -> {exact_match['no']}")
        return exact_match["no"]

    coa_names = [coa["name"] for coa in coa_list]

    prompt = f"""
You are helping to match an expense to the most appropriate Chart of Account (COA).

Here is a list of existing COA names:
{json.dumps(coa_names, indent=2)}

The expense name is: "{expense_name}"
Transaction type: "{context_type}"

MATCHING PRIORITY:
1. FIRST PRIORITY: Look for COA names that exactly match "{expense_name}" (case-insensitive).
2. SECOND PRIORITY: Look for names that contain "{expense_name}".
3. THIRD PRIORITY: Look for similar or related words (e.g., "Fuel Cost" vs "Fuel Surcharge").

INSTRUCTIONS:
- You MUST respond with the EXACT COA name from the list above.
- Do NOT make up or alter names.
- Only respond with "None" if no match is found at all.

Best matching COA name:
"""

    response_name = ask_gpt(prompt).strip()
    print("[GPT MATCHED COA NAME]", response_name)

    matched = next(
        (c for c in coa_list if c["name"].lower() == response_name.lower()), None
    )
    if matched:
        return matched["no"]

    # If not found → create new COA using just the expense name
    fresh_coa_list = get_all_expense_coas(company_id)

    # Double-check after refresh
    existing_check = next(
        (c for c in fresh_coa_list if c["name"].lower() == expense_name.lower()), None
    )
    if existing_check:
        print(
            f"[FOUND AFTER REFRESH] COA '{expense_name}' already exists with no: {existing_check['no']}"
        )
        return existing_check["no"]

    # Get max COA number
    max_no = max(int(c["no"]) for c in fresh_coa_list if c["no"].isdigit())
    new_no = str(max_no + 1)

    # Avoid duplicate COA numbers
    number_taken = next((c for c in fresh_coa_list if c["no"] == new_no), None)
    if number_taken:
        max_no = max(int(c["no"]) for c in fresh_coa_list if c["no"].isdigit())
        new_no = str(max_no + 1)

    account_type = "EXPENSE" if "pph" in expense_name.lower() else "OTHER_EXPENSE"
    print(
        f"[CREATE] Creating new COA: {expense_name} with no: {new_no} (type: {account_type})"
    )

    if account_type == "EXPENSE":
        result = create_pph_account(expense_name, new_no, company_id)
    else:
        result = create_other_expense_coa(expense_name, new_no, company_id)

    print("[CREATE COA RESULT]", result)

    if result.get("s"):
        return new_no
    else:
        # Final fallback: check if it exists now
        post_creation_check = get_all_expense_coas(company_id)
        existing = next(
            (
                c
                for c in post_creation_check
                if c["name"].lower() == expense_name.lower()
            ),
            None,
        )
        if existing:
            print(
                f"[FOUND AFTER FAILED CREATE] COA exists: {existing['name']} -> {existing['no']}"
            )
            return existing["no"]

        raise Exception(f"Failed to create COA for {expense_name}: {result}")
