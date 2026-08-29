# type: ignore
import os
from datetime import datetime, timedelta
from functools import wraps
from typing import List

import jwt
from flask import jsonify, request
from sqlalchemy import asc, desc
from sqlalchemy.orm import joinedload
from werkzeug.security import check_password_hash, generate_password_hash

from extensions import session_local
from models.auth_models import Database, Permission, Role, User
from models.token_model import Company

JWT_SECRET = os.getenv("JWT_SECRET", "secret")
JWT_ALG = "HS256"
JWT_EXPIRE_MINUTES = int(os.getenv("JWT_EXPIRE_MINUTES", "60"))

DEFAULT_MENUS: List[tuple[str, str]] = [
    ("Upload documents", "/upload-documents"),
    ("Dashboard", "/dashboard"),
    ("Document", "/documents"),
    ("Document/Sales Invoice", "/sales-invoice-logs"),
    ("Document/Purchase Invoice", "/purchase-invoice-logs"),
    ("Document/Bank Statement", "/bank-statement-logs"),
    ("Document/Sales Receipt", "/sales-transactions"),
    ("Document/Purchase Payment", "/purchase-transactions"),
    ("Document/Other Payment", "/other-payment"),
    ("Document/Other Deposit", "/other-deposit"),
    ("Company", "/company"),
    ("Company/Create Company", "/create-company"),
    ("Company/List Company", "/list-company"),
    ("Role", "/roles"),
    ("Role/Create Role", "/create-role"),
    ("Role/List Roles", "/roles"),
    ("User", "/users"),
    ("User/Create User", "/create-user"),
    ("User/List Users", "/users"),
    ("User/Reset Password", "/reset-password"),
    ("Export File", "/export-file"),
]


def generate_token(user: User) -> str:
    payload = {
        "user_id": user.id,
        "database_id": user.database_id,
        "exp": datetime.utcnow() + timedelta(minutes=JWT_EXPIRE_MINUTES),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


def token_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        token = request.headers.get("Authorization")
        if not token:
            return (
                jsonify({"status_code": "INV-999", "message": "Missing token"}),
                401,
            )
        try:
            if token.lower().startswith("bearer "):
                token = token[7:]
            payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
            request.user_id = payload["user_id"]
            request.database_id = payload["database_id"]
        except Exception:
            return (
                jsonify({"status_code": "INV-999", "message": "Invalid token"}),
                401,
            )
        return fn(*args, **kwargs)

    return wrapper


def authenticate(email: str, password: str) -> str | None:
    session = session_local()
    try:
        user = session.query(User).filter(User.email == email).first()
        if user and check_password_hash(user.password, password):
            return generate_token(user)
    finally:
        session.close()
    return None


def create_app_superadmin(
    email: str, password: str, name: str | None = None, photo: str | None = None
):
    """Create the application wide superadmin user."""
    session = session_local()
    try:
        app_db = session.query(Database).filter(Database.name == "app").first()
        if not app_db:
            app_db = Database(name="app")
            session.add(app_db)
            session.flush()

        role = (
            session.query(Role)
            .filter(Role.database_id == app_db.id, Role.name == "app_superadmin")
            .first()
        )
        if not role:
            role = Role(name="app_superadmin", database_id=app_db.id)
            session.add(role)

        if session.query(User).filter(User.email == email).first():
            raise ValueError("User already exists")

        user = User(
            email=email,
            password=generate_password_hash(password),
            database_id=app_db.id,
            name=name,
            photo=photo,
        )
        user.roles.append(role)
        session.add(user)
        session.commit()
        return user
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def create_database_with_superadmin(
    name: str,
    email: str,
    password: str,
    user_name: str | None = None,
    photo: str | None = None,
):
    """Create a new customer database along with its superadmin account."""
    session = session_local()
    try:
        db = Database(name=name)
        session.add(db)
        session.flush()  # acquire database id

        # ensure default permissions exist before assigning them
        generate_default_permissions()

        role = Role(name="superadmin", database_id=db.id)
        session.add(role)

        # grant all existing permissions to the superadmin role
        all_perms = session.query(Permission).all()
        role.permissions.extend(all_perms)

        user = User(
            email=email,
            password=generate_password_hash(password),
            database_id=db.id,
            name=user_name,
            photo=photo,
        )
        user.roles.append(role)
        session.add(user)

        session.commit()
        return db
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def generate_default_permissions() -> None:
    """Seed default permissions and grant them to every superadmin role."""
    session = session_local()
    try:
        for menu, path in DEFAULT_MENUS:
            perm = session.query(Permission).filter(Permission.menu == menu).first()
            if not perm:
                perm = Permission(menu=menu, path=path)
                session.add(perm)
            else:
                if path and perm.path != path:
                    perm.path = path
        session.commit()

        # ensure all superadmin roles have every permission
        permissions = session.query(Permission).all()
        super_roles = session.query(Role).filter(Role.name == "superadmin").all()
        updated = False
        for role in super_roles:
            for perm in permissions:
                if perm not in role.permissions:
                    role.permissions.append(perm)
                    updated = True
        if updated:
            session.commit()
    finally:
        session.close()


def is_app_superadmin(user_id: int) -> bool:
    session = session_local()
    try:
        user = session.get(User, user_id)
        if not user:
            return False
        for role in user.roles:
            if role.name == "app_superadmin":
                return True
        return False
    finally:
        session.close()


def is_db_superadmin(user_id: int, database_id: int) -> bool:
    session = session_local()
    try:
        user = session.get(User, user_id)
        if not user or user.database_id != database_id:
            return False
        return any(role.name == "superadmin" for role in user.roles)
    finally:
        session.close()


def create_role(database_id: int, name: str, permission_ids: List[int]) -> Role:
    session = session_local()
    try:
        role = Role(name=name, database_id=database_id)
        session.add(role)
        if permission_ids:
            perms = (
                session.query(Permission)
                .filter(Permission.id.in_(permission_ids))
                .all()
            )
            if len(perms) != len(set(permission_ids)):
                raise ValueError("Invalid permission id")
            role.permissions.extend(perms)
        session.commit()
        return role
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def assign_role_and_companies(
    user_id: int, role_id: int, company_ids: List[int]
) -> User:
    session = session_local()
    try:
        user = session.get(User, user_id)
        role = session.get(Role, role_id)
        if not user or not role:
            raise ValueError("User or role not found")
        if user.database_id != role.database_id:
            raise ValueError("Role and user must belong to same database")
        if role not in user.roles:
            user.roles.append(role)
        for cid in company_ids:
            company = session.get(Company, cid)
            if (
                company
                and company.database_id == user.database_id
                and company not in user.companies
            ):
                user.companies.append(company)
        session.commit()
        return user
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def _get_all_company_ids(database_id: int, session) -> List[int]:
    comps = session.query(Company.id).filter(Company.database_id == database_id).all()
    return [c[0] for c in comps]


def get_user_company_ids(user_id: int) -> List[int]:
    """Return list of company IDs accessible by the user."""
    session = session_local()
    try:
        user = session.get(User, user_id)
        if not user:
            return []
        if any(r.name == "superadmin" for r in user.roles):
            return _get_all_company_ids(user.database_id, session)
        return [c.id for c in user.companies]
    finally:
        session.close()


def has_company_access(user_id: int, company_id: int) -> bool:
    """Check if a user may access the given company."""
    return company_id in get_user_company_ids(user_id)


def filter_company_ids_for_user(user_id: int, ids: List[int]) -> List[int]:
    allowed = set(get_user_company_ids(user_id))
    return [cid for cid in ids if cid in allowed]


def get_user_permissions(user_id: int) -> List[Permission]:
    """Return the list of permissions for a user."""
    session = session_local()
    try:
        user = session.get(User, user_id)
        if not user:
            return []
        perms: dict[int, Permission] = {}
        for role in user.roles:
            for p in role.permissions:
                perms[p.id] = p
        return list(perms.values())
    finally:
        session.close()


def _build_menu_tree(perms: List[Permission]) -> List[dict]:
    """Transform permissions into a nested menu tree including paths and IDs."""

    # map full menu names to their permission objects for quick lookup
    menu_map = {p.menu: p for p in perms}

    tree: dict[str, dict] = {}
    for perm in perms:
        parts = perm.menu.split("/")
        prefix: list[str] = []
        current = tree
        for part in parts:
            prefix.append(part)
            key = "/".join(prefix)
            if part not in current:
                current[part] = {"_child": {}, "_path": None, "_id": None}
            if key in menu_map:
                item = menu_map[key]
                current[part]["_id"] = item.id
                if item.path:
                    current[part]["_path"] = item.path
            current = current[part]["_child"]

    def _convert(node: dict) -> List[dict]:
        out = []
        for name, child in sorted(
            node.items(), key=lambda item: item[1].get("_id") or 0
        ):
            out.append(
                {
                    "id": child.get("_id"),
                    "name": name,
                    "path": child["_path"],
                    "children": _convert(child["_child"]),
                }
            )
        return out

    return _convert(tree)


def create_user(
    database_id: int,
    email: str,
    password: str,
    name: str | None = None,
    photo: str | None = None,
) -> User:
    """Create a new user under the given database."""
    session = session_local()
    try:
        if session.query(User).filter(User.email == email).first():
            raise ValueError("User already exists")
        user = User(
            email=email,
            password=generate_password_hash(password),
            database_id=database_id,
            name=name,
            photo=photo,
        )
        session.add(user)
        session.commit()
        return user
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def reset_user_password(user_id: int, old_password: str, new_password: str) -> User:
    """Update a user's password after verifying the old password."""
    session = session_local()
    try:
        user = session.get(User, user_id)
        if not user:
            raise ValueError("User not found")
        if not check_password_hash(user.password, old_password):
            raise ValueError("Invalid old password")
        user.password = generate_password_hash(new_password)
        session.commit()
        return user
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def get_roles(database_id: int, search: str | None = None) -> List[Role]:
    """Return all roles for a database, eagerly loading permissions.

    Optionally filter by name using a case-insensitive substring search.
    """
    session = session_local()
    try:
        query = (
            session.query(Role)
            .options(joinedload(Role.permissions))
            .filter(Role.database_id == database_id)
        )
        if search:
            query = query.filter(Role.name.ilike(f"%{search}%"))
        return query.all()
    finally:
        session.close()


def get_users(
    database_id: int,
    sort_by: str = "updated_at",
    sort_order: str = "desc",
    limit: int = 10,
    offset: int = 0,
) -> tuple[List[User], int]:
    """Return paginated users with roles and companies for a database."""
    session = session_local()
    try:
        query = (
            session.query(User)
            .options(joinedload(User.roles), joinedload(User.companies))
            .filter(User.database_id == database_id)
        )
        total_count = query.count()
        sort_column = getattr(User, sort_by)
        query = query.order_by(
            desc(sort_column) if sort_order == "desc" else asc(sort_column)
        )
        users = query.offset(offset).limit(limit).all()
        # ensure relationships are loaded before session closes
        for u in users:
            u.roles
            u.companies
        return users, total_count
    finally:
        session.close()


def get_users(
    database_id: int,
    sort_by: str = "updated_at",
    sort_order: str = "desc",
    limit: int = 10,
    offset: int = 0,
) -> tuple[List[User], int]:
    """Return paginated users with roles and companies for a database."""
    session = session_local()
    try:
        query = (
            session.query(User)
            .options(joinedload(User.roles), joinedload(User.companies))
            .filter(User.database_id == database_id)
        )
        total_count = query.count()
        sort_column = getattr(User, sort_by)
        query = query.order_by(
            desc(sort_column) if sort_order == "desc" else asc(sort_column)
        )
        users = query.offset(offset).limit(limit).all()
        # ensure relationships are loaded before session closes
        for u in users:
            u.roles
            u.companies
        return users, total_count
    finally:
        session.close()


def update_role_and_companies(
    user_id: int, role_id: int, company_ids: List[int]
) -> User:
    """Replace user's role and company assignments."""
    session = session_local()
    try:
        user = session.get(User, user_id)
        role = session.get(Role, role_id)
        if not user or not role:
            raise ValueError("User or role not found")
        if user.database_id != role.database_id:
            raise ValueError("Role and user must belong to same database")
        if role.name == "superadmin":
            existing = (
                session.query(User)
                .join(User.roles)
                .filter(User.database_id == user.database_id, Role.name == "superadmin")
                .first()
            )
            if existing and existing.id != user_id:
                raise ValueError("Database already has a superadmin user")
        user.roles = [role]
        user.companies.clear()
        for cid in company_ids:
            company = session.get(Company, cid)
            if company and company.database_id == user.database_id:
                user.companies.append(company)
        session.commit()
        return user
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def update_role_permissions(
    role_id: int, permission_ids: List[int], name: str | None = None
) -> Role:
    """Replace role permissions with the provided set and optionally update name."""
    session = session_local()
    try:
        role = session.get(Role, role_id)
        if not role:
            raise ValueError("Role not found")
        if name:
            if name.lower() == "superadmin":
                raise ValueError("Role name 'superadmin' is reserved")
            role.name = name
        perms: List[Permission] = []
        if permission_ids:
            perms = (
                session.query(Permission)
                .filter(Permission.id.in_(permission_ids))
                .all()
            )
            if len(perms) != len(set(permission_ids)):
                raise ValueError("Invalid permission id")
        role.permissions = perms
        session.commit()
        return role
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()
