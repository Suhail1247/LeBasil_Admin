# Module Map

## Materials
- Aroma Chemicals
- Naturals
- Solvents
- Packaging Materials

The API stores category-specific materials with supplier, unit, stock, reorder level, unit cost and CAS data.

## Inventory
- Raw Materials
- Packaging
- Finished Products

Inventory records use the shared Entity model in the starter. This can be replaced by dedicated StockLedger / Warehouse / Lot models when implementing multi-warehouse accounting.

## Formulas
- Active
- Archived
- Versions
- Experiments

Formula versions are embedded in the Formula document. Each version can hold ingredients, percentages, quantity, process and yield target.

## Production
- Batch Creation
- Batch History
- Production Reports

Batches have batch number, product, formula, quantity, status, production/completion dates and operator.

## Evaluation
- Blotter
- Skin
- Performance

Evaluation records support score, duration and observations.

## Finance
- Sales
- Purchases
- Expenses
- Profit & Loss

Finance records are typed as sale, purchase or expense. Dashboard derives estimated profit from these records.

## Documents
- SDS
- IFRA
- COA
- Specifications

Document metadata includes reference, material/product, version, expiry and file URL. File storage itself should be connected to S3/Cloudinary/etc. for production.

## Accounts
- Admin
- Manager
- Staff
- Viewer

Admin/manager can view accounts. Admin can change roles/status. Passwords are hashed with bcrypt.

## Remaining expansion
Recommended next business-grade models:
- Warehouse / StockMovement / Lot
- Formula approval workflow
- Raw-material lot traceability
- PurchaseOrder / SalesOrder / Invoice
- Supplier pricing history
- Product BOM
- Batch consumption and yield
- QC release
- Document file upload
- AuditLog
- Notifications
