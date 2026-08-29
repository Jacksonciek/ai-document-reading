# type: ignore
from datetime import datetime

from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from extensions import session_local
from models.token_model import AccurateToken


def get_current_token(company_id: int | None = None) -> AccurateToken | None:
    """Retrieve the latest token from the database.

    If ``company_id`` is provided, the query will be filtered by that company.
    """
    session = session_local()
    try:
        query = session.query(AccurateToken)
        if company_id is not None:
            query = query.filter(AccurateToken.company_id == company_id)
        token = query.order_by(AccurateToken.id.desc()).first()
        return token
    except SQLAlchemyError as e:
        print(f"[DB ERROR] Failed to get token: {e}")
        return None
    finally:
        session.close()


def save_or_update_token(access_token: str, refresh_token: str, company_id: int) -> None:
    """Save a new token or update an existing one for a company."""
    session = session_local()
    try:
        existing_token = (
            session.query(AccurateToken)
            .filter(AccurateToken.company_id == company_id)
            .first()
        )
        if existing_token:
            existing_token.access_token = access_token
            existing_token.refresh_token = refresh_token
            existing_token.updated_at = datetime.utcnow()
        else:
            new_token = AccurateToken(
                access_token=access_token,
                refresh_token=refresh_token,
                company_id=company_id,
            )
            session.add(new_token)
        session.commit()
    except SQLAlchemyError as e:
        session.rollback()
        print(f"[DB ERROR] Failed to save/update token: {e}")
    finally:
        session.close()
