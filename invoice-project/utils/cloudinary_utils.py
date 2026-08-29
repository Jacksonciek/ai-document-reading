# type: ignore

import os
from io import BytesIO

import cloudinary
import cloudinary.uploader
import pandas as pd
from dotenv import load_dotenv

load_dotenv()  # Load from .env if not already loaded

# Setup konfigurasi Cloudinary
cloudinary.config(
    cloud_name=os.getenv("CLOUDINARY_CLOUD_NAME"),
    api_key=os.getenv("CLOUDINARY_API_KEY"),
    api_secret=os.getenv("CLOUDINARY_API_SECRET"),
    secure=True,
)


def upload_file_to_cloudinary(file_stream, folder="documents", public_id=None):
    """
    Uploads a file-like object to Cloudinary and returns the secure URL.

    Args:
        file_stream: A file-like object (e.g., from request.files["file"])
        folder (str): Cloudinary folder name
        public_id (str): Optional custom public_id

    Returns:
        str: secure URL of the uploaded file
    """
    try:
        upload_result = cloudinary.uploader.upload(
            file_stream, folder=folder, public_id=public_id, resource_type="auto"
        )
        return upload_result["secure_url"]
    except Exception as e:
        raise Exception(f"Cloudinary upload failed: {str(e)}")

def export_to_excel_and_upload(df: pd.DataFrame, filename: str, folder: str) -> str:
    output = BytesIO()

    with pd.ExcelWriter(output, engine="xlsxwriter") as writer:
        df.to_excel(writer, sheet_name="Sheet1", index=False)
        workbook = writer.book
        worksheet = writer.sheets["Sheet1"]

        # Buat format wrap text
        wrap_format = workbook.add_format({"text_wrap": True, "valign": "top"})

        # Terapkan format ke semua kolom
        for col_num, value in enumerate(df.columns.values):
            worksheet.set_column(col_num, col_num, 30, wrap_format)

    output.seek(0)

    return upload_file_to_cloudinary(
        output,
        folder=folder,
        public_id=f"{folder}/{filename}",  # <- sertakan nama file lengkap
    )
