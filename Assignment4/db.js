// الاتصال بـ MySQL وإنشاء الداتابيز والجداول (السؤال 1)
const mysql = require('mysql2/promise');

// ⚠️ عدّل اليوزر والباسورد حسب MySQL اللي على جهازك
const config = {
  host: 'localhost',
  user: 'root',
  password: '',
};

const DB_NAME = 'retail_store';

// Connection Pool: مجموعة اتصالات جاهزة بنستخدمها بدل ما نفتح اتصال لكل request
const pool = mysql.createPool({
  ...config,
  database: DB_NAME,
  connectionLimit: 10,
  dateStrings: true,     // التاريخ يرجع زي ما هو '2025-05-20'
  decimalNumbers: true,  // السعر يرجع رقم مش string
});

async function initDB() {
  // اتصال مؤقت من غير database علشان ننشئها لو مش موجودة
  const connection = await mysql.createConnection(config);
  await connection.query(`CREATE DATABASE IF NOT EXISTS ${DB_NAME}`);
  await connection.end();

  // Suppliers الأول لأن Products بيشاور عليه
  await pool.query(`
    CREATE TABLE IF NOT EXISTS Suppliers (
      SupplierID    INT PRIMARY KEY AUTO_INCREMENT,
      SupplierName  TEXT,
      ContactNumber TEXT
    )`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS Products (
      ProductID     INT PRIMARY KEY AUTO_INCREMENT,
      ProductName   TEXT,
      Price         DECIMAL(10,2),
      StockQuantity INT,
      SupplierID    INT,
      FOREIGN KEY (SupplierID) REFERENCES Suppliers(SupplierID)
    )`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS Sales (
      SaleID       INT PRIMARY KEY AUTO_INCREMENT,
      ProductID    INT,
      QuantitySold INT,
      SaleDate     DATE,
      FOREIGN KEY (ProductID) REFERENCES Products(ProductID)
    )`);
}

module.exports = { pool, initDB, DB_NAME };
