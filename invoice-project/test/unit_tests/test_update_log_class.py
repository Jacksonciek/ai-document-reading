import unittest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

import database
from model_constructor import DocModels, TransactionModels
from models.auth_models import Database
from models.token_model import Base, Company


class UpdateLogClassTest(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        TestingSession = sessionmaker(bind=self.engine)
        database.engine = self.engine
        database.SessionLocal = TestingSession
        Base.metadata.create_all(self.engine)
        self.doc_map = DocModels()
        self.trans_map = TransactionModels()
        self.db = database.DocumentDB(self.doc_map, self.trans_map)

        session = TestingSession()
        db_obj = Database(name="test_db")
        session.add(db_obj)
        session.commit()
        comp = Company(database_id=db_obj.id, company_name="c1")
        session.add(comp)
        session.commit()
        self.company_id = comp.id
        session.close()

    def tearDown(self):
        Base.metadata.drop_all(self.engine)

    def test_update_class_moves_row(self):
        session = database.SessionLocal()
        PurchaseLog = self.doc_map.get_log_model("PurchaseInvoice")
        SalesLog = self.doc_map.get_log_model("SalesInvoice")
        log = PurchaseLog(
            id="1",
            class_type="PurchaseInvoice",
            status="rejected",
            company_id=self.company_id,
            cloud_url="url",
        )
        session.add(log)
        session.commit()

        result, status = self.db.update_rejected_log_class(
            log_id="1", current_type="PurchaseInvoice", new_type="SalesInvoice"
        )
        self.assertEqual(status, 200)
        session.close()
        session = database.SessionLocal()
        self.assertIsNone(session.query(PurchaseLog).filter_by(id="1").first())
        new_log = session.query(SalesLog).filter_by(id="1").first()
        self.assertIsNotNone(new_log)
        self.assertEqual(new_log.class_type, "SalesInvoice")
        self.assertEqual(new_log.status, "pending")
        session.close()


if __name__ == "__main__":
    unittest.main()
