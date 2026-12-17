const express = require('express');
const { pool, initDB, DB_NAME } = require('./db');

const app = express();
app.use(express.json()); // علشان نقرأ الـ JSON اللي جاي في الـ body

/* ===================== 2) Products CRUD ===================== */

app.post('/products', async (req, res) => {
  const { ProductName, Price, StockQuantity, SupplierID } = req.body ?? {};
  if (!ProductName || Price === undefined || StockQuantity === undefined || !SupplierID) {
    return res.status(400).json({ message: 'ProductName, Price, StockQuantity, SupplierID are required' });
  }
  // علامات ? بتحمينا من SQL Injection
  const [result] = await pool.query(
    'INSERT INTO Products (ProductName, Price, StockQuantity, SupplierID) VALUES (?, ?, ?, ?)',
    [ProductName, Price, StockQuantity, SupplierID]
  );
  res.status(201).json({ message: 'Product created', ProductID: result.insertId });
});

app.get('/products', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM Products');
  res.json(rows);
});

app.get('/products/:id', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM Products WHERE ProductID = ?', [req.params.id]);
  if (rows.length === 0) return res.status(404).json({ message: 'Product not found' });
  res.json(rows[0]);
});

app.put('/products/:id', async (req, res) => {
  const { ProductName, Price, StockQuantity, SupplierID } = req.body ?? {};
  // COALESCE: لو القيمة مبعتهاش، سيب القديمة
  const [result] = await pool.query(
    `UPDATE Products SET
       ProductName   = COALESCE(?, ProductName),
       Price         = COALESCE(?, Price),
       StockQuantity = COALESCE(?, StockQuantity),
       SupplierID    = COALESCE(?, SupplierID)
     WHERE ProductID = ?`,
    [ProductName ?? null, Price ?? null, StockQuantity ?? null, SupplierID ?? null, req.params.id]
  );
  if (result.affectedRows === 0) return res.status(404).json({ message: 'Product not found' });
  res.json({ message: 'Product updated' });
});

app.delete('/products/:id', async (req, res) => {
  const [result] = await pool.query('DELETE FROM Products WHERE ProductID = ?', [req.params.id]);
  if (result.affectedRows === 0) return res.status(404).json({ message: 'Product not found' });
  res.json({ message: 'Product deleted' });
});

/* ===================== 3) Suppliers CRUD ===================== */

app.post('/suppliers', async (req, res) => {
  const { SupplierName, ContactNumber } = req.body ?? {};
  if (!SupplierName || !ContactNumber) {
    return res.status(400).json({ message: 'SupplierName and ContactNumber are required' });
  }
  const [result] = await pool.query(
    'INSERT INTO Suppliers (SupplierName, ContactNumber) VALUES (?, ?)',
    [SupplierName, ContactNumber]
  );
  res.status(201).json({ message: 'Supplier created', SupplierID: result.insertId });
});

app.get('/suppliers', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM Suppliers');
  res.json(rows);
});

app.put('/suppliers/:id', async (req, res) => {
  const { SupplierName, ContactNumber } = req.body ?? {};
  const [result] = await pool.query(
    `UPDATE Suppliers SET
       SupplierName  = COALESCE(?, SupplierName),
       ContactNumber = COALESCE(?, ContactNumber)
     WHERE SupplierID = ?`,
    [SupplierName ?? null, ContactNumber ?? null, req.params.id]
  );
  if (result.affectedRows === 0) return res.status(404).json({ message: 'Supplier not found' });
  res.json({ message: 'Supplier updated' });
});

app.delete('/suppliers/:id', async (req, res) => {
  const [result] = await pool.query('DELETE FROM Suppliers WHERE SupplierID = ?', [req.params.id]);
  if (result.affectedRows === 0) return res.status(404).json({ message: 'Supplier not found' });
  res.json({ message: 'Supplier deleted' });
});

/* ===================== 4) Sales ===================== */

app.post('/sales', async (req, res) => {
  const { ProductID, QuantitySold, SaleDate } = req.body ?? {};
  if (!ProductID || !(QuantitySold > 0) || !SaleDate) {
    return res.status(400).json({ message: 'ProductID, QuantitySold (> 0), SaleDate are required' });
  }
  const [result] = await pool.query(
    'INSERT INTO Sales (ProductID, QuantitySold, SaleDate) VALUES (?, ?, ?)',
    [ProductID, QuantitySold, SaleDate]
  );
  res.status(201).json({ message: 'Sale recorded', SaleID: result.insertId });
});

app.get('/sales', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM Sales');
  res.json(rows);
});

app.get('/sales/product/:productId', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM Sales WHERE ProductID = ?', [req.params.productId]);
  res.json(rows);
});

/* ===================== 5) تعديلات على الداتابيز ===================== */

app.patch('/db/add-category', async (req, res) => {
  await pool.query('ALTER TABLE Products ADD COLUMN Category VARCHAR(100)');
  res.json({ message: 'Category column added' });
});

app.patch('/db/remove-category', async (req, res) => {
  await pool.query('ALTER TABLE Products DROP COLUMN Category');
  res.json({ message: 'Category column removed' });
});

app.patch('/db/contact-number', async (req, res) => {
  await pool.query('ALTER TABLE Suppliers MODIFY ContactNumber VARCHAR(15)');
  res.json({ message: 'ContactNumber changed to VARCHAR(15)' });
});

app.patch('/db/product-name-not-null', async (req, res) => {
  await pool.query('ALTER TABLE Products MODIFY ProductName TEXT NOT NULL');
  res.json({ message: 'ProductName is now NOT NULL' });
});

/* ===================== 6) إدخال البيانات المطلوبة ===================== */

app.post('/seed', async (req, res) => {
  const [exists] = await pool.query("SELECT * FROM Suppliers WHERE SupplierName = 'FreshFoods'");
  if (exists.length > 0) return res.status(409).json({ message: 'Data already inserted' });

  // Transaction: يا كله يتضاف يا مفيش حاجة تتضاف
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [supplier] = await connection.query(
      'INSERT INTO Suppliers (SupplierName, ContactNumber) VALUES (?, ?)',
      ['FreshFoods', '01001234567']
    );
    const supplierId = supplier.insertId;

    const addProduct = 'INSERT INTO Products (ProductName, Price, StockQuantity, SupplierID) VALUES (?, ?, ?, ?)';
    const [milk] = await connection.query(addProduct, ['Milk', 15.0, 50, supplierId]);
    await connection.query(addProduct, ['Bread', 10.0, 30, supplierId]);
    await connection.query(addProduct, ['Eggs', 20.0, 40, supplierId]);

    await connection.query(
      'INSERT INTO Sales (ProductID, QuantitySold, SaleDate) VALUES (?, ?, ?)',
      [milk.insertId, 2, '2025-05-20']
    );

    await connection.commit();
    res.status(201).json({ message: 'Data inserted' });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release(); // رجّع الاتصال للـ pool
  }
});

/* ===================== 7 و 8 ===================== */

app.patch('/products/bread/price', async (req, res) => {
  const [result] = await pool.query("UPDATE Products SET Price = 25.00 WHERE ProductName = 'Bread'");
  if (result.affectedRows === 0) return res.status(404).json({ message: 'Bread not found' });
  res.json({ message: 'Bread price updated to 25.00' });
});

// 8) مسح Eggs بالاسم
app.delete('/products/name/eggs', async (req, res) => {
  const [result] = await pool.query("DELETE FROM Products WHERE ProductName = 'Eggs'");
  if (result.affectedRows === 0) return res.status(404).json({ message: 'Eggs not found' });
  res.json({ message: 'Eggs deleted' });
});

/* ===================== 9 - 13) Reports ===================== */

// 9) إجمالي الكمية المباعة لكل منتج
app.get('/reports/total-sold', async (req, res) => {
  const [rows] = await pool.query(`
    SELECT p.ProductID, p.ProductName, COALESCE(SUM(s.QuantitySold), 0) AS TotalSold
    FROM Products p
    LEFT JOIN Sales s ON p.ProductID = s.ProductID
    GROUP BY p.ProductID, p.ProductName`);
  res.json(rows);
});

// 10) المنتج صاحب أكبر مخزون
app.get('/reports/highest-stock', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM Products ORDER BY StockQuantity DESC LIMIT 1');
  res.json(rows[0] ?? null);
});

// 11) الموردين اللي اسمهم بيبدأ بحرف F
app.get('/reports/suppliers-f', async (req, res) => {
  const [rows] = await pool.query("SELECT * FROM Suppliers WHERE SupplierName LIKE 'F%'");
  res.json(rows);
});

// 12) المنتجات اللي متباعتش خالص
app.get('/reports/never-sold', async (req, res) => {
  const [rows] = await pool.query(`
    SELECT p.*
    FROM Products p
    LEFT JOIN Sales s ON p.ProductID = s.ProductID
    WHERE s.SaleID IS NULL`);
  res.json(rows);
});

// 13) كل المبيعات ومعاها اسم المنتج (JOIN)
app.get('/reports/sales', async (req, res) => {
  const [rows] = await pool.query(`
    SELECT p.ProductName, s.QuantitySold, s.SaleDate
    FROM Sales s
    JOIN Products p ON s.ProductID = p.ProductID`);
  res.json(rows);
});

/* ===================== 14 - 16) اليوزر والصلاحيات ===================== */

const ADMIN_KEY = 'admin123';
const MANAGER = "'store_manager'@'localhost'";

// Middleware: محدش يدخل على /admin غير اللي معاه المفتاح
app.use('/admin', (req, res, next) => {
  if (req.headers['x-admin-key'] !== ADMIN_KEY) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  next();
});

// 14) إنشاء اليوزر وإعطاؤه SELECT, INSERT, UPDATE على كل الجداول
app.post('/admin/create-manager', async (req, res) => {
  await pool.query(`CREATE USER IF NOT EXISTS ${MANAGER} IDENTIFIED BY 'Store@12345'`);
  await pool.query(`GRANT SELECT, INSERT, UPDATE ON ${DB_NAME}.* TO ${MANAGER}`);
  res.json({ message: 'store_manager created and permissions granted' });
});

// 15) سحب صلاحية UPDATE
app.post('/admin/revoke-update', async (req, res) => {
  await pool.query(`REVOKE UPDATE ON ${DB_NAME}.* FROM ${MANAGER}`);
  res.json({ message: 'UPDATE revoked' });
});

// 16) إعطاء DELETE على جدول Sales بس
app.post('/admin/grant-delete', async (req, res) => {
  await pool.query(`GRANT DELETE ON ${DB_NAME}.Sales TO ${MANAGER}`);
  res.json({ message: 'DELETE granted on Sales only' });
});

/* ===================== Errors + تشغيل السيرفر ===================== */

// أي error في أي route بييجي هنا (Express 5 بيعمل ده لوحده مع async)
app.use((error, req, res, next) => {
  res.status(500).json({ message: 'Something went wrong', error: error.message });
});

initDB()
  .then(() => app.listen(3000, () => console.log('Server running on http://localhost:3000')))
  .catch((error) => console.error('Database error:', error.message));
