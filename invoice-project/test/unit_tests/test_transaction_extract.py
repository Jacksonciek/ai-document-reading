# type: ignore
import unittest

from dotenv import load_dotenv

load_dotenv()

from journal_agent import TransactionAgent
from model_constructor import BaseTransaction, TransactionModels

class TransactionTests(unittest.TestCase):
    tms = TransactionModels()   
    agent = TransactionAgent(tms)

    def test_extract_payment(self):
        desc = "Description: $405.00 outgoing payment from Tokyo Consulting Group to Horizon Marketing Ltd. and NovaTech Hardware Solutions for Invoice Reference Number TCG-P-2025-002."
        res = self.agent.process_description(desc)

        self.assertEqual(res.class_type, "PurchaseInvoice")
        self.assertAlmostEqual(405.00, res.payment)
        self.assertEqual("USD", res.currency)
        self.assertEqual(res.ref_number, "TCG-P-2025-002")

    def test_extract_sales(self):
        desc = """
        Tanggal 2025-05-08 13:00:00
        Desc Penerimaan uang dari invoice SI-123
        Total Rp. 20.000.000
        """
        res = self.agent.process_description(desc)

        self.assertEqual(res.class_type, "SalesInvoice")
        self.assertAlmostEqual(20_000_000, res.payment)
        self.assertEqual("IDR", res.currency)
        self.assertEqual(res.ref_number, "SI-123")

    def test_others(self):
        desc = """
            Tanggal 2025-05-09 13:00:00
            Desc Bayar gaji karyawan
            Total 50.000.000
        """

        res = self.agent.process_description(desc)
        self.assertEqual(res.class_type, "OtherPayment")


if __name__ == "__main__":
    unittest.main()
