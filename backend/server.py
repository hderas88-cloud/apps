from fastapi import FastAPI, APIRouter, HTTPException, Query, Depends
from fastapi.responses import StreamingResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timedelta
from bson import ObjectId
import io
from enum import Enum
import hashlib
import secrets

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'business_management')]

# Create the main app
app = FastAPI(title="Business Management API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer(auto_error=False)

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ===== ENUMS =====
class UserRole(str, Enum):
    ADMIN = "admin"
    VENDEDOR = "vendedor"
    CAJERO = "cajero"

class PaymentMethod(str, Enum):
    CASH = "cash"
    CARD = "card"
    TRANSFER = "transfer"

class InvoiceStatus(str, Enum):
    PENDING = "pending"
    PAID = "paid"
    CANCELLED = "cancelled"
    PARTIAL = "partial"

class MovementType(str, Enum):
    IN = "in"
    OUT = "out"
    ADJUSTMENT = "adjustment"
    SALE = "sale"
    PURCHASE = "purchase"

# ===== AUTH MODELS =====
class UserBase(BaseModel):
    email: str
    name: str
    role: UserRole = UserRole.VENDEDOR
    is_active: bool = True

class UserCreate(BaseModel):
    email: str
    name: str
    password: str
    role: UserRole = UserRole.VENDEDOR

class User(UserBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=datetime.utcnow)

class UserInDB(User):
    password_hash: str

class LoginRequest(BaseModel):
    email: str
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict

# ===== AUTH FUNCTIONS =====
def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode()).hexdigest()

def verify_password(password: str, password_hash: str) -> bool:
    return hash_password(password) == password_hash

def generate_token() -> str:
    return secrets.token_urlsafe(32)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> Optional[User]:
    if not credentials:
        return None
    token = credentials.credentials
    session = await db.sessions.find_one({"token": token, "expires_at": {"$gt": datetime.utcnow()}})
    if not session:
        return None
    user = await db.users.find_one({"id": session["user_id"]})
    if not user:
        return None
    return User(**user)

# ===== MODELS =====
class CategoryBase(BaseModel):
    name: str
    description: Optional[str] = ""
    color: Optional[str] = "#3B82F6"
    icon: Optional[str] = "cube"

class Category(CategoryBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=datetime.utcnow)

class ProductBase(BaseModel):
    name: str
    sku: str
    category_id: Optional[str] = None
    description: Optional[str] = ""
    price: float
    cost: float
    stock: int = 0
    min_stock: int = 5
    image: Optional[str] = None  # Base64 image
    barcode: Optional[str] = None
    is_active: bool = True

class Product(ProductBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

class CustomerBase(BaseModel):
    name: str
    email: Optional[str] = ""
    phone: Optional[str] = ""
    address: Optional[str] = ""
    notes: Optional[str] = ""

class Customer(CustomerBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=datetime.utcnow)
    total_purchases: float = 0
    purchase_count: int = 0

class SupplierBase(BaseModel):
    name: str
    email: Optional[str] = ""
    phone: Optional[str] = ""
    address: Optional[str] = ""
    contact_person: Optional[str] = ""
    notes: Optional[str] = ""

class Supplier(SupplierBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=datetime.utcnow)
    total_purchases: float = 0

class CartItem(BaseModel):
    product_id: str
    product_name: str
    quantity: int
    price: float
    cost: float
    subtotal: float

class SaleBase(BaseModel):
    items: List[CartItem]
    customer_id: Optional[str] = None
    subtotal: float
    tax_rate: float = 0.0
    tax_amount: float = 0.0
    discount: float = 0.0
    total: float
    payment_method: PaymentMethod
    notes: Optional[str] = ""

class Sale(SaleBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    invoice_number: str = ""
    created_at: datetime = Field(default_factory=datetime.utcnow)
    status: InvoiceStatus = InvoiceStatus.PAID

class InvoiceBase(BaseModel):
    customer_id: Optional[str] = None
    customer_name: Optional[str] = ""
    items: List[CartItem]
    subtotal: float
    tax_rate: float = 0.0
    tax_amount: float = 0.0
    discount: float = 0.0
    total: float
    payment_method: Optional[PaymentMethod] = None
    status: InvoiceStatus = InvoiceStatus.PENDING
    due_date: Optional[datetime] = None
    notes: Optional[str] = ""

class Invoice(InvoiceBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    invoice_number: str = ""
    created_at: datetime = Field(default_factory=datetime.utcnow)
    paid_at: Optional[datetime] = None

class PurchasePaymentStatus(str, Enum):
    PENDING = "pending"
    PAID = "paid"
    PARTIAL = "partial"

class PurchaseItem(BaseModel):
    product_id: str
    product_name: str
    quantity: int
    cost: float
    subtotal: float

class PurchaseBase(BaseModel):
    supplier_id: str
    supplier_name: Optional[str] = ""
    items: List[PurchaseItem]
    subtotal: float
    tax_amount: float = 0.0
    total: float
    payment_status: PurchasePaymentStatus = PurchasePaymentStatus.PENDING
    payment_method: Optional[PaymentMethod] = None
    notes: Optional[str] = ""

class Purchase(PurchaseBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    purchase_number: str = ""
    created_at: datetime = Field(default_factory=datetime.utcnow)
    paid_at: Optional[datetime] = None

class ExpenseCategoryBase(BaseModel):
    name: str
    color: Optional[str] = "#EF4444"

class ExpenseCategory(ExpenseCategoryBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))

class ExpenseBase(BaseModel):
    category_id: str
    category_name: Optional[str] = ""
    amount: float
    description: str
    date: datetime = Field(default_factory=datetime.utcnow)

class Expense(ExpenseBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=datetime.utcnow)

class InventoryMovement(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    product_id: str
    product_name: str
    movement_type: MovementType
    quantity: int
    reference_id: Optional[str] = None  # Sale ID, Purchase ID, etc.
    notes: Optional[str] = ""
    created_at: datetime = Field(default_factory=datetime.utcnow)

class Settings(BaseModel):
    id: str = "settings"
    business_name: str = "My Business"
    currency: str = "USD"
    tax_rate: float = 0.0
    address: Optional[str] = ""
    phone: Optional[str] = ""
    email: Optional[str] = ""
    logo: Optional[str] = None  # Base64 image
    receipt_message: Optional[str] = "¡Gracias por su compra!"
    auto_sku: bool = False  # Auto-generate numeric SKU
    sku_prefix: Optional[str] = ""  # Optional prefix for SKU

# ===== INVENTORY COUNT MODEL =====
class InventoryCountItem(BaseModel):
    product_id: str
    product_name: str
    system_stock: int
    counted_stock: int
    difference: int
    notes: Optional[str] = ""

class InventoryCount(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    items: List[InventoryCountItem]
    counted_by: Optional[str] = ""
    status: str = "completed"  # pending, completed
    created_at: datetime = Field(default_factory=datetime.utcnow)

# ===== HELPER FUNCTIONS =====
async def get_next_invoice_number():
    result = await db.counters.find_one_and_update(
        {"_id": "invoice"},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=True
    )
    return f"INV-{result['seq']:06d}"

async def get_next_purchase_number():
    result = await db.counters.find_one_and_update(
        {"_id": "purchase"},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=True
    )
    return f"PUR-{result['seq']:06d}"

async def get_next_sku():
    """Generate next numeric SKU"""
    result = await db.counters.find_one_and_update(
        {"_id": "sku"},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=True
    )
    settings = await db.settings.find_one({"id": "settings"})
    prefix = settings.get("sku_prefix", "") if settings else ""
    return f"{prefix}{result['seq']:06d}"

async def get_next_sale_number():
    result = await db.counters.find_one_and_update(
        {"_id": "sale"},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=True
    )
    return f"VTA-{result['seq']:06d}"

async def log_inventory_movement(product_id: str, product_name: str, movement_type: MovementType, quantity: int, reference_id: str = None, notes: str = ""):
    movement = InventoryMovement(
        product_id=product_id,
        product_name=product_name,
        movement_type=movement_type,
        quantity=quantity,
        reference_id=reference_id,
        notes=notes
    )
    await db.inventory_movements.insert_one(movement.model_dump())

# ===== AUTH ENDPOINTS =====
@api_router.post("/auth/register", response_model=Token)
async def register(user_data: UserCreate):
    # Check if user exists
    existing = await db.users.find_one({"email": user_data.email.lower()})
    if existing:
        raise HTTPException(status_code=400, detail="El correo ya está registrado")
    
    # Create user
    user = UserInDB(
        email=user_data.email.lower(),
        name=user_data.name,
        role=user_data.role,
        password_hash=hash_password(user_data.password)
    )
    await db.users.insert_one(user.model_dump())
    
    # Create session
    token = generate_token()
    session = {
        "token": token,
        "user_id": user.id,
        "created_at": datetime.utcnow(),
        "expires_at": datetime.utcnow() + timedelta(days=30)
    }
    await db.sessions.insert_one(session)
    
    return Token(
        access_token=token,
        user={"id": user.id, "email": user.email, "name": user.name, "role": user.role}
    )

@api_router.post("/auth/login", response_model=Token)
async def login(credentials: LoginRequest):
    user = await db.users.find_one({"email": credentials.email.lower()})
    if not user:
        raise HTTPException(status_code=401, detail="Credenciales inválidas")
    
    if not verify_password(credentials.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Credenciales inválidas")
    
    if not user.get("is_active", True):
        raise HTTPException(status_code=401, detail="Usuario desactivado")
    
    # Create session
    token = generate_token()
    session = {
        "token": token,
        "user_id": user["id"],
        "created_at": datetime.utcnow(),
        "expires_at": datetime.utcnow() + timedelta(days=30)
    }
    await db.sessions.insert_one(session)
    
    return Token(
        access_token=token,
        user={"id": user["id"], "email": user["email"], "name": user["name"], "role": user["role"]}
    )

@api_router.post("/auth/logout")
async def logout(credentials: HTTPAuthorizationCredentials = Depends(security)):
    if credentials:
        await db.sessions.delete_one({"token": credentials.credentials})
    return {"message": "Sesión cerrada"}

@api_router.get("/auth/me")
async def get_me(current_user: User = Depends(get_current_user)):
    if not current_user:
        raise HTTPException(status_code=401, detail="No autenticado")
    return {"id": current_user.id, "email": current_user.email, "name": current_user.name, "role": current_user.role}

@api_router.get("/users", response_model=List[dict])
async def get_users(current_user: User = Depends(get_current_user)):
    if not current_user or current_user.role != UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Solo administradores pueden ver usuarios")
    users = await db.users.find().to_list(1000)
    return [{"id": u["id"], "email": u["email"], "name": u["name"], "role": u["role"], "is_active": u.get("is_active", True)} for u in users]

@api_router.put("/users/{user_id}")
async def update_user(user_id: str, role: UserRole = None, is_active: bool = None, current_user: User = Depends(get_current_user)):
    if not current_user or current_user.role != UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Solo administradores pueden modificar usuarios")
    
    update_data = {}
    if role is not None:
        update_data["role"] = role
    if is_active is not None:
        update_data["is_active"] = is_active
    
    if not update_data:
        raise HTTPException(status_code=400, detail="No hay datos para actualizar")
    
    result = await db.users.find_one_and_update(
        {"id": user_id},
        {"$set": update_data},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    
    return {"id": result["id"], "email": result["email"], "name": result["name"], "role": result["role"], "is_active": result.get("is_active", True)}

# ===== CATEGORIES ENDPOINTS =====
@api_router.get("/categories", response_model=List[Category])
async def get_categories():
    categories = await db.categories.find().to_list(1000)
    return [Category(**cat) for cat in categories]

@api_router.post("/categories", response_model=Category)
async def create_category(category: CategoryBase):
    cat_obj = Category(**category.model_dump())
    await db.categories.insert_one(cat_obj.model_dump())
    return cat_obj

@api_router.put("/categories/{category_id}", response_model=Category)
async def update_category(category_id: str, category: CategoryBase):
    result = await db.categories.find_one_and_update(
        {"id": category_id},
        {"$set": category.model_dump()},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Category not found")
    return Category(**result)

@api_router.delete("/categories/{category_id}")
async def delete_category(category_id: str):
    result = await db.categories.delete_one({"id": category_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Category not found")
    return {"message": "Category deleted"}

# ===== PRODUCTS ENDPOINTS =====
@api_router.get("/products", response_model=List[Product])
async def get_products(
    category_id: Optional[str] = None,
    search: Optional[str] = None,
    low_stock: Optional[bool] = False,
    active_only: Optional[bool] = True
):
    query = {}
    if category_id:
        query["category_id"] = category_id
    if active_only:
        query["is_active"] = True
    if low_stock:
        query["$expr"] = {"$lte": ["$stock", "$min_stock"]}
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"sku": {"$regex": search, "$options": "i"}},
            {"barcode": {"$regex": search, "$options": "i"}}
        ]
    
    products = await db.products.find(query).to_list(1000)
    return [Product(**prod) for prod in products]

@api_router.get("/products/{product_id}", response_model=Product)
async def get_product(product_id: str):
    product = await db.products.find_one({"id": product_id})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return Product(**product)

@api_router.get("/products/barcode/{barcode}", response_model=Product)
async def get_product_by_barcode(barcode: str):
    product = await db.products.find_one({"barcode": barcode})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return Product(**product)

@api_router.post("/products", response_model=Product)
async def create_product(product: ProductBase):
    sku = product.sku
    
    # Auto-generate SKU if empty and auto_sku is enabled
    if not sku or sku.strip() == '':
        settings = await db.settings.find_one({"id": "settings"})
        if settings and settings.get("auto_sku", False):
            sku = await get_next_sku()
        else:
            raise HTTPException(status_code=400, detail="SKU es requerido")
    
    # Check if SKU already exists
    existing = await db.products.find_one({"sku": sku})
    if existing:
        raise HTTPException(status_code=400, detail="SKU ya existe")
    
    # Create product with the SKU
    product_data = product.model_dump()
    product_data["sku"] = sku
    prod_obj = Product(**product_data)
    await db.products.insert_one(prod_obj.model_dump())
    
    # Log initial stock if any
    if product.stock > 0:
        await log_inventory_movement(
            prod_obj.id, prod_obj.name, MovementType.IN, 
            product.stock, notes="Initial stock"
        )
    
    return prod_obj

@api_router.put("/products/{product_id}", response_model=Product)
async def update_product(product_id: str, product: ProductBase):
    update_data = product.model_dump()
    update_data["updated_at"] = datetime.utcnow()
    
    result = await db.products.find_one_and_update(
        {"id": product_id},
        {"$set": update_data},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Product not found")
    return Product(**result)

@api_router.delete("/products/{product_id}")
async def delete_product(product_id: str):
    result = await db.products.delete_one({"id": product_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    return {"message": "Product deleted"}

@api_router.post("/products/{product_id}/adjust-stock")
async def adjust_stock(product_id: str, quantity: int, notes: str = ""):
    product = await db.products.find_one({"id": product_id})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    new_stock = product["stock"] + quantity
    if new_stock < 0:
        raise HTTPException(status_code=400, detail="Insufficient stock")
    
    await db.products.update_one(
        {"id": product_id},
        {"$set": {"stock": new_stock, "updated_at": datetime.utcnow()}}
    )
    
    movement_type = MovementType.IN if quantity > 0 else MovementType.OUT
    await log_inventory_movement(
        product_id, product["name"], MovementType.ADJUSTMENT,
        abs(quantity), notes=notes or f"Stock adjustment: {'+' if quantity > 0 else ''}{quantity}"
    )
    
    return {"message": "Stock adjusted", "new_stock": new_stock}

# ===== CUSTOMERS ENDPOINTS =====
@api_router.get("/customers", response_model=List[Customer])
async def get_customers(search: Optional[str] = None):
    query = {}
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"email": {"$regex": search, "$options": "i"}},
            {"phone": {"$regex": search, "$options": "i"}}
        ]
    customers = await db.customers.find(query).to_list(1000)
    return [Customer(**cust) for cust in customers]

@api_router.get("/customers/{customer_id}", response_model=Customer)
async def get_customer(customer_id: str):
    customer = await db.customers.find_one({"id": customer_id})
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    return Customer(**customer)

@api_router.post("/customers", response_model=Customer)
async def create_customer(customer: CustomerBase):
    cust_obj = Customer(**customer.model_dump())
    await db.customers.insert_one(cust_obj.model_dump())
    return cust_obj

@api_router.put("/customers/{customer_id}", response_model=Customer)
async def update_customer(customer_id: str, customer: CustomerBase):
    result = await db.customers.find_one_and_update(
        {"id": customer_id},
        {"$set": customer.model_dump()},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Customer not found")
    return Customer(**result)

@api_router.delete("/customers/{customer_id}")
async def delete_customer(customer_id: str):
    result = await db.customers.delete_one({"id": customer_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Customer not found")
    return {"message": "Customer deleted"}

# ===== SUPPLIERS ENDPOINTS =====
@api_router.get("/suppliers", response_model=List[Supplier])
async def get_suppliers(search: Optional[str] = None):
    query = {}
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"email": {"$regex": search, "$options": "i"}}
        ]
    suppliers = await db.suppliers.find(query).to_list(1000)
    return [Supplier(**sup) for sup in suppliers]

@api_router.post("/suppliers", response_model=Supplier)
async def create_supplier(supplier: SupplierBase):
    sup_obj = Supplier(**supplier.model_dump())
    await db.suppliers.insert_one(sup_obj.model_dump())
    return sup_obj

@api_router.put("/suppliers/{supplier_id}", response_model=Supplier)
async def update_supplier(supplier_id: str, supplier: SupplierBase):
    result = await db.suppliers.find_one_and_update(
        {"id": supplier_id},
        {"$set": supplier.model_dump()},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Supplier not found")
    return Supplier(**result)

@api_router.delete("/suppliers/{supplier_id}")
async def delete_supplier(supplier_id: str):
    result = await db.suppliers.delete_one({"id": supplier_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Supplier not found")
    return {"message": "Supplier deleted"}

# ===== SALES ENDPOINTS =====
@api_router.get("/sales", response_model=List[Sale])
async def get_sales(
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    customer_id: Optional[str] = None
):
    query = {}
    if start_date:
        query["created_at"] = {"$gte": start_date}
    if end_date:
        if "created_at" in query:
            query["created_at"]["$lte"] = end_date
        else:
            query["created_at"] = {"$lte": end_date}
    if customer_id:
        query["customer_id"] = customer_id
    
    sales = await db.sales.find(query).sort("created_at", -1).to_list(1000)
    return [Sale(**sale) for sale in sales]

@api_router.get("/sales/{sale_id}", response_model=Sale)
async def get_sale(sale_id: str):
    sale = await db.sales.find_one({"id": sale_id})
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found")
    return Sale(**sale)

@api_router.post("/sales", response_model=Sale)
async def create_sale(sale: SaleBase):
    # Generate invoice number
    invoice_number = await get_next_invoice_number()
    
    # Create sale object
    sale_obj = Sale(**sale.model_dump(), invoice_number=invoice_number)
    
    # Update product stock
    for item in sale.items:
        product = await db.products.find_one({"id": item.product_id})
        if not product:
            raise HTTPException(status_code=404, detail=f"Product {item.product_id} not found")
        if product["stock"] < item.quantity:
            raise HTTPException(status_code=400, detail=f"Insufficient stock for {product['name']}")
        
        new_stock = product["stock"] - item.quantity
        await db.products.update_one(
            {"id": item.product_id},
            {"$set": {"stock": new_stock, "updated_at": datetime.utcnow()}}
        )
        
        # Log inventory movement
        await log_inventory_movement(
            item.product_id, item.product_name, MovementType.SALE,
            item.quantity, sale_obj.id, f"Sale {invoice_number}"
        )
    
    # Update customer stats if customer_id provided
    if sale.customer_id:
        await db.customers.update_one(
            {"id": sale.customer_id},
            {"$inc": {"total_purchases": sale.total, "purchase_count": 1}}
        )
    
    await db.sales.insert_one(sale_obj.model_dump())
    return sale_obj

# ===== INVOICES ENDPOINTS =====
@api_router.get("/invoices", response_model=List[Invoice])
async def get_invoices(
    status: Optional[InvoiceStatus] = None,
    customer_id: Optional[str] = None
):
    query = {}
    if status:
        query["status"] = status
    if customer_id:
        query["customer_id"] = customer_id
    
    invoices = await db.invoices.find(query).sort("created_at", -1).to_list(1000)
    return [Invoice(**inv) for inv in invoices]

@api_router.get("/invoices/{invoice_id}", response_model=Invoice)
async def get_invoice(invoice_id: str):
    invoice = await db.invoices.find_one({"id": invoice_id})
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    return Invoice(**invoice)

@api_router.post("/invoices", response_model=Invoice)
async def create_invoice(invoice: InvoiceBase):
    invoice_number = await get_next_invoice_number()
    inv_obj = Invoice(**invoice.model_dump(), invoice_number=invoice_number)
    await db.invoices.insert_one(inv_obj.model_dump())
    return inv_obj

@api_router.put("/invoices/{invoice_id}/pay")
async def pay_invoice(invoice_id: str, payment_method: PaymentMethod):
    invoice = await db.invoices.find_one({"id": invoice_id})
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    # Update invoice status
    await db.invoices.update_one(
        {"id": invoice_id},
        {"$set": {
            "status": InvoiceStatus.PAID,
            "payment_method": payment_method,
            "paid_at": datetime.utcnow()
        }}
    )
    
    # Update product stock
    for item in invoice["items"]:
        product = await db.products.find_one({"id": item["product_id"]})
        if product:
            new_stock = product["stock"] - item["quantity"]
            await db.products.update_one(
                {"id": item["product_id"]},
                {"$set": {"stock": max(0, new_stock), "updated_at": datetime.utcnow()}}
            )
            await log_inventory_movement(
                item["product_id"], item["product_name"], MovementType.SALE,
                item["quantity"], invoice_id, f"Invoice {invoice['invoice_number']}"
            )
    
    # Update customer stats
    if invoice.get("customer_id"):
        await db.customers.update_one(
            {"id": invoice["customer_id"]},
            {"$inc": {"total_purchases": invoice["total"], "purchase_count": 1}}
        )
    
    return {"message": "Invoice paid successfully"}

@api_router.delete("/invoices/{invoice_id}")
async def cancel_invoice(invoice_id: str):
    result = await db.invoices.update_one(
        {"id": invoice_id},
        {"$set": {"status": InvoiceStatus.CANCELLED}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Invoice not found")
    return {"message": "Invoice cancelled"}

# ===== PURCHASES ENDPOINTS =====
@api_router.get("/purchases", response_model=List[Purchase])
async def get_purchases(
    supplier_id: Optional[str] = None,
    payment_status: Optional[str] = None
):
    query = {}
    if supplier_id:
        query["supplier_id"] = supplier_id
    if payment_status:
        query["payment_status"] = payment_status
    purchases = await db.purchases.find(query).sort("created_at", -1).to_list(1000)
    return [Purchase(**pur) for pur in purchases]

@api_router.get("/purchases/{purchase_id}", response_model=Purchase)
async def get_purchase(purchase_id: str):
    purchase = await db.purchases.find_one({"id": purchase_id})
    if not purchase:
        raise HTTPException(status_code=404, detail="Purchase not found")
    return Purchase(**purchase)

@api_router.post("/purchases", response_model=Purchase)
async def create_purchase(purchase: PurchaseBase):
    purchase_number = await get_next_purchase_number()
    
    # Get supplier name
    supplier = await db.suppliers.find_one({"id": purchase.supplier_id})
    supplier_name = supplier["name"] if supplier else ""
    
    # Set paid_at if payment is made immediately
    paid_at = datetime.utcnow() if purchase.payment_status == PurchasePaymentStatus.PAID else None
    
    # Exclude supplier_name from model_dump to avoid duplicate
    purchase_data = purchase.model_dump(exclude={'supplier_name'})
    
    pur_obj = Purchase(
        **purchase_data,
        purchase_number=purchase_number,
        supplier_name=supplier_name,
        paid_at=paid_at
    )
    
    # Update product stock
    for item in purchase.items:
        product = await db.products.find_one({"id": item.product_id})
        if product:
            new_stock = product["stock"] + item.quantity
            await db.products.update_one(
                {"id": item.product_id},
                {"$set": {"stock": new_stock, "updated_at": datetime.utcnow()}}
            )
            await log_inventory_movement(
                item.product_id, item.product_name, MovementType.PURCHASE,
                item.quantity, pur_obj.id, f"Purchase {purchase_number}"
            )
    
    # Update supplier stats
    if supplier:
        await db.suppliers.update_one(
            {"id": purchase.supplier_id},
            {"$inc": {"total_purchases": purchase.total}}
        )
    
    await db.purchases.insert_one(pur_obj.model_dump())
    return pur_obj

@api_router.put("/purchases/{purchase_id}/pay")
async def pay_purchase(purchase_id: str, payment_method: PaymentMethod):
    """Mark a purchase as paid"""
    purchase = await db.purchases.find_one({"id": purchase_id})
    if not purchase:
        raise HTTPException(status_code=404, detail="Purchase not found")
    
    if purchase.get("payment_status") == "paid":
        raise HTTPException(status_code=400, detail="Purchase is already paid")
    
    await db.purchases.update_one(
        {"id": purchase_id},
        {"$set": {
            "payment_status": PurchasePaymentStatus.PAID,
            "payment_method": payment_method,
            "paid_at": datetime.utcnow()
        }}
    )
    
    return {"message": "Purchase marked as paid"}

@api_router.delete("/purchases/{purchase_id}")
async def delete_purchase(purchase_id: str):
    """Delete a purchase (only if pending)"""
    purchase = await db.purchases.find_one({"id": purchase_id})
    if not purchase:
        raise HTTPException(status_code=404, detail="Purchase not found")
    
    result = await db.purchases.delete_one({"id": purchase_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Purchase not found")
    return {"message": "Purchase deleted"}

# ===== EXPENSE CATEGORIES ENDPOINTS =====
@api_router.get("/expense-categories", response_model=List[ExpenseCategory])
async def get_expense_categories():
    categories = await db.expense_categories.find().to_list(100)
    return [ExpenseCategory(**cat) for cat in categories]

@api_router.post("/expense-categories", response_model=ExpenseCategory)
async def create_expense_category(category: ExpenseCategoryBase):
    cat_obj = ExpenseCategory(**category.model_dump())
    await db.expense_categories.insert_one(cat_obj.model_dump())
    return cat_obj

@api_router.put("/expense-categories/{category_id}", response_model=ExpenseCategory)
async def update_expense_category(category_id: str, category: ExpenseCategoryBase):
    result = await db.expense_categories.find_one_and_update(
        {"id": category_id},
        {"$set": category.model_dump()},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Categoría de gasto no encontrada")
    return ExpenseCategory(**result)

@api_router.delete("/expense-categories/{category_id}")
async def delete_expense_category(category_id: str):
    # Check if there are expenses using this category
    expenses_count = await db.expenses.count_documents({"category_id": category_id})
    if expenses_count > 0:
        raise HTTPException(status_code=400, detail=f"No se puede eliminar: hay {expenses_count} gastos asociados")
    
    result = await db.expense_categories.delete_one({"id": category_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Categoría no encontrada")
    return {"message": "Categoría eliminada"}

# ===== SALE DETAIL ENDPOINT =====
@api_router.get("/sales/{sale_id}", response_model=Sale)
async def get_sale(sale_id: str):
    sale = await db.sales.find_one({"id": sale_id})
    if not sale:
        raise HTTPException(status_code=404, detail="Venta no encontrada")
    return Sale(**sale)

# ===== EXPENSES ENDPOINTS =====
@api_router.get("/expenses", response_model=List[Expense])
async def get_expenses(
    category_id: Optional[str] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None
):
    query = {}
    if category_id:
        query["category_id"] = category_id
    if start_date:
        query["date"] = {"$gte": start_date}
    if end_date:
        if "date" in query:
            query["date"]["$lte"] = end_date
        else:
            query["date"] = {"$lte": end_date}
    
    expenses = await db.expenses.find(query).sort("date", -1).to_list(1000)
    return [Expense(**exp) for exp in expenses]

@api_router.post("/expenses", response_model=Expense)
async def create_expense(expense: ExpenseBase):
    # Get category name
    category = await db.expense_categories.find_one({"id": expense.category_id})
    category_name = category["name"] if category else ""
    
    exp_obj = Expense(**expense.model_dump(), category_name=category_name)
    await db.expenses.insert_one(exp_obj.model_dump())
    return exp_obj

@api_router.delete("/expenses/{expense_id}")
async def delete_expense(expense_id: str):
    result = await db.expenses.delete_one({"id": expense_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Expense not found")
    return {"message": "Expense deleted"}

# ===== INVENTORY MOVEMENTS ENDPOINTS =====
@api_router.get("/inventory-movements", response_model=List[InventoryMovement])
async def get_inventory_movements(
    product_id: Optional[str] = None,
    limit: int = 100
):
    query = {}
    if product_id:
        query["product_id"] = product_id
    movements = await db.inventory_movements.find(query).sort("created_at", -1).to_list(limit)
    return [InventoryMovement(**mov) for mov in movements]

# ===== SETTINGS ENDPOINTS =====
@api_router.get("/settings", response_model=Settings)
async def get_settings():
    settings = await db.settings.find_one({"id": "settings"})
    if not settings:
        default_settings = Settings()
        await db.settings.insert_one(default_settings.model_dump())
        return default_settings
    return Settings(**settings)

@api_router.put("/settings", response_model=Settings)
async def update_settings(settings: Settings):
    await db.settings.update_one(
        {"id": "settings"},
        {"$set": settings.model_dump()},
        upsert=True
    )
    return settings

# ===== DASHBOARD / REPORTS ENDPOINTS =====
@api_router.get("/dashboard/stats")
async def get_dashboard_stats():
    today = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    month_start = today.replace(day=1)
    
    # Today's sales
    today_sales = await db.sales.find({"created_at": {"$gte": today}}).to_list(1000)
    today_total = sum(s["total"] for s in today_sales)
    today_count = len(today_sales)
    
    # Monthly sales
    monthly_sales = await db.sales.find({"created_at": {"$gte": month_start}}).to_list(1000)
    monthly_total = sum(s["total"] for s in monthly_sales)
    monthly_count = len(monthly_sales)
    
    # Calculate profit (revenue - cost)
    monthly_cost = 0
    for sale in monthly_sales:
        for item in sale.get("items", []):
            monthly_cost += item.get("cost", 0) * item.get("quantity", 0)
    monthly_profit = monthly_total - monthly_cost
    
    # Monthly expenses
    monthly_expenses = await db.expenses.find({"date": {"$gte": month_start}}).to_list(1000)
    expenses_total = sum(e["amount"] for e in monthly_expenses)
    
    # Low stock products
    low_stock_products = await db.products.find({
        "$expr": {"$lte": ["$stock", "$min_stock"]},
        "is_active": True
    }).to_list(100)
    
    # Product counts
    total_products = await db.products.count_documents({"is_active": True})
    
    return {
        "today_sales": today_total,
        "today_sales_count": today_count,
        "monthly_sales": monthly_total,
        "monthly_sales_count": monthly_count,
        "monthly_profit": monthly_profit,
        "monthly_expenses": expenses_total,
        "low_stock_count": len(low_stock_products),
        "low_stock_products": [{"id": p["id"], "name": p["name"], "stock": p["stock"], "min_stock": p["min_stock"]} for p in low_stock_products[:5]],
        "total_products": total_products
    }

@api_router.get("/reports/sales")
async def get_sales_report(
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    group_by: str = "day"  # day, week, month
):
    if not start_date:
        start_date = datetime.utcnow() - timedelta(days=30)
    if not end_date:
        end_date = datetime.utcnow()
    
    sales = await db.sales.find({
        "created_at": {"$gte": start_date, "$lte": end_date}
    }).to_list(10000)
    
    # Group sales by date
    sales_by_date = {}
    for sale in sales:
        date_key = sale["created_at"].strftime("%Y-%m-%d")
        if date_key not in sales_by_date:
            sales_by_date[date_key] = {"total": 0, "count": 0, "profit": 0}
        sales_by_date[date_key]["total"] += sale["total"]
        sales_by_date[date_key]["count"] += 1
        for item in sale.get("items", []):
            profit = (item.get("price", 0) - item.get("cost", 0)) * item.get("quantity", 0)
            sales_by_date[date_key]["profit"] += profit
    
    # Best selling products
    product_sales = {}
    for sale in sales:
        for item in sale.get("items", []):
            pid = item["product_id"]
            if pid not in product_sales:
                product_sales[pid] = {"name": item["product_name"], "quantity": 0, "revenue": 0}
            product_sales[pid]["quantity"] += item["quantity"]
            product_sales[pid]["revenue"] += item["subtotal"]
    
    best_sellers = sorted(product_sales.values(), key=lambda x: x["quantity"], reverse=True)[:10]
    
    return {
        "period": {"start": start_date.isoformat(), "end": end_date.isoformat()},
        "total_sales": sum(s["total"] for s in sales),
        "total_transactions": len(sales),
        "sales_by_date": [{"date": k, **v} for k, v in sorted(sales_by_date.items())],
        "best_sellers": best_sellers
    }

@api_router.get("/reports/profit-loss")
async def get_profit_loss_report(
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None
):
    if not start_date:
        start_date = datetime.utcnow().replace(day=1, hour=0, minute=0, second=0)
    if not end_date:
        end_date = datetime.utcnow()
    
    # Sales revenue
    sales = await db.sales.find({
        "created_at": {"$gte": start_date, "$lte": end_date}
    }).to_list(10000)
    
    total_revenue = sum(s["total"] for s in sales)
    total_cost = 0
    for sale in sales:
        for item in sale.get("items", []):
            total_cost += item.get("cost", 0) * item.get("quantity", 0)
    
    # Expenses
    expenses = await db.expenses.find({
        "date": {"$gte": start_date, "$lte": end_date}
    }).to_list(1000)
    total_expenses = sum(e["amount"] for e in expenses)
    
    # Group expenses by category
    expenses_by_category = {}
    for exp in expenses:
        cat = exp.get("category_name", "Other")
        if cat not in expenses_by_category:
            expenses_by_category[cat] = 0
        expenses_by_category[cat] += exp["amount"]
    
    gross_profit = total_revenue - total_cost
    net_profit = gross_profit - total_expenses
    
    return {
        "period": {"start": start_date.isoformat(), "end": end_date.isoformat()},
        "revenue": total_revenue,
        "cost_of_goods": total_cost,
        "gross_profit": gross_profit,
        "expenses": total_expenses,
        "expenses_by_category": expenses_by_category,
        "net_profit": net_profit,
        "profit_margin": (net_profit / total_revenue * 100) if total_revenue > 0 else 0
    }

@api_router.get("/reports/inventory")
async def get_inventory_report():
    products = await db.products.find({"is_active": True}).to_list(1000)
    
    total_stock_value = 0
    total_retail_value = 0
    low_stock_items = []
    out_of_stock = []
    
    for product in products:
        stock_value = product["stock"] * product["cost"]
        retail_value = product["stock"] * product["price"]
        total_stock_value += stock_value
        total_retail_value += retail_value
        
        if product["stock"] == 0:
            out_of_stock.append({
                "id": product["id"],
                "name": product["name"],
                "sku": product["sku"]
            })
        elif product["stock"] <= product["min_stock"]:
            low_stock_items.append({
                "id": product["id"],
                "name": product["name"],
                "sku": product["sku"],
                "stock": product["stock"],
                "min_stock": product["min_stock"]
            })
    
    return {
        "total_products": len(products),
        "total_stock_value": total_stock_value,
        "total_retail_value": total_retail_value,
        "potential_profit": total_retail_value - total_stock_value,
        "low_stock_count": len(low_stock_items),
        "out_of_stock_count": len(out_of_stock),
        "low_stock_items": low_stock_items,
        "out_of_stock_items": out_of_stock
    }

# ===== INVENTORY COUNT ENDPOINTS =====
class InventoryCountCreate(BaseModel):
    items: List[InventoryCountItem]
    counted_by: Optional[str] = ""
    apply_adjustments: bool = True

@api_router.get("/inventory-counts", response_model=List[InventoryCount])
async def get_inventory_counts():
    counts = await db.inventory_counts.find().sort("created_at", -1).to_list(100)
    return [InventoryCount(**count) for count in counts]

@api_router.post("/inventory-counts", response_model=InventoryCount)
async def create_inventory_count(count_data: InventoryCountCreate):
    """Create inventory count and optionally apply stock adjustments"""
    count_obj = InventoryCount(
        items=count_data.items,
        counted_by=count_data.counted_by,
        status="completed"
    )
    
    # Apply stock adjustments if requested
    if count_data.apply_adjustments:
        for item in count_data.items:
            if item.difference != 0:
                # Update product stock
                await db.products.update_one(
                    {"id": item.product_id},
                    {"$set": {"stock": item.counted_stock, "updated_at": datetime.utcnow()}}
                )
                # Log inventory movement
                movement_type = MovementType.ADJUSTMENT
                await log_inventory_movement(
                    item.product_id,
                    item.product_name,
                    movement_type,
                    item.difference,
                    count_obj.id,
                    f"Conteo físico: {item.notes or 'Ajuste de inventario'}"
                )
    
    await db.inventory_counts.insert_one(count_obj.model_dump())
    return count_obj

@api_router.post("/inventory-counts/single")
async def count_single_product(product_id: str, counted_stock: int, notes: Optional[str] = ""):
    """Count a single product and adjust stock"""
    product = await db.products.find_one({"id": product_id})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    system_stock = product["stock"]
    difference = counted_stock - system_stock
    
    # Update stock
    await db.products.update_one(
        {"id": product_id},
        {"$set": {"stock": counted_stock, "updated_at": datetime.utcnow()}}
    )
    
    # Log movement
    if difference != 0:
        await log_inventory_movement(
            product_id,
            product["name"],
            MovementType.ADJUSTMENT,
            difference,
            notes=f"Conteo físico: {notes or 'Ajuste individual'}"
        )
    
    return {
        "product_id": product_id,
        "product_name": product["name"],
        "previous_stock": system_stock,
        "new_stock": counted_stock,
        "difference": difference
    }

# ===== SKU GENERATION ENDPOINT =====
@api_router.get("/generate-sku")
async def generate_sku():
    """Generate next numeric SKU"""
    sku = await get_next_sku()
    return {"sku": sku}

# ===== SEED DATA ENDPOINT =====
@api_router.post("/seed-data")
async def seed_sample_data():
    """Seed the database with sample data for testing"""
    
    # Check if data already exists
    existing_products = await db.products.count_documents({})
    if existing_products > 0:
        return {"message": "Data already exists", "products": existing_products}
    
    # Create categories
    categories = [
        Category(name="Electronics", description="Electronic devices and accessories", color="#3B82F6", icon="tv"),
        Category(name="Clothing", description="Apparel and fashion items", color="#8B5CF6", icon="shirt"),
        Category(name="Food & Beverages", description="Food items and drinks", color="#10B981", icon="fast-food"),
        Category(name="Home & Garden", description="Home improvement and garden supplies", color="#F59E0B", icon="home"),
        Category(name="Office Supplies", description="Office and stationery items", color="#6B7280", icon="briefcase"),
    ]
    
    for cat in categories:
        await db.categories.insert_one(cat.model_dump())
    
    # Create products
    products = [
        # Electronics
        Product(name="Wireless Mouse", sku="ELEC-001", category_id=categories[0].id, price=29.99, cost=15.00, stock=50, min_stock=10, barcode="1234567890123"),
        Product(name="USB-C Hub", sku="ELEC-002", category_id=categories[0].id, price=49.99, cost=25.00, stock=30, min_stock=5, barcode="1234567890124"),
        Product(name="Bluetooth Speaker", sku="ELEC-003", category_id=categories[0].id, price=79.99, cost=40.00, stock=25, min_stock=5, barcode="1234567890125"),
        Product(name="Phone Charger", sku="ELEC-004", category_id=categories[0].id, price=19.99, cost=8.00, stock=100, min_stock=20, barcode="1234567890126"),
        Product(name="Wireless Earbuds", sku="ELEC-005", category_id=categories[0].id, price=59.99, cost=30.00, stock=40, min_stock=10, barcode="1234567890127"),
        
        # Clothing
        Product(name="Cotton T-Shirt", sku="CLTH-001", category_id=categories[1].id, price=24.99, cost=10.00, stock=80, min_stock=15, barcode="2234567890123"),
        Product(name="Denim Jeans", sku="CLTH-002", category_id=categories[1].id, price=49.99, cost=22.00, stock=45, min_stock=10, barcode="2234567890124"),
        Product(name="Winter Jacket", sku="CLTH-003", category_id=categories[1].id, price=89.99, cost=45.00, stock=20, min_stock=5, barcode="2234567890125"),
        Product(name="Running Shoes", sku="CLTH-004", category_id=categories[1].id, price=79.99, cost=35.00, stock=35, min_stock=8, barcode="2234567890126"),
        
        # Food & Beverages
        Product(name="Organic Coffee (1lb)", sku="FOOD-001", category_id=categories[2].id, price=14.99, cost=7.00, stock=60, min_stock=15, barcode="3234567890123"),
        Product(name="Green Tea Box", sku="FOOD-002", category_id=categories[2].id, price=8.99, cost=4.00, stock=75, min_stock=20, barcode="3234567890124"),
        Product(name="Protein Bars (12pk)", sku="FOOD-003", category_id=categories[2].id, price=24.99, cost=12.00, stock=40, min_stock=10, barcode="3234567890125"),
        Product(name="Mineral Water (24pk)", sku="FOOD-004", category_id=categories[2].id, price=9.99, cost=5.00, stock=50, min_stock=15, barcode="3234567890126"),
        
        # Home & Garden
        Product(name="LED Desk Lamp", sku="HOME-001", category_id=categories[3].id, price=34.99, cost=15.00, stock=30, min_stock=8, barcode="4234567890123"),
        Product(name="Plant Pot Set", sku="HOME-002", category_id=categories[3].id, price=29.99, cost=12.00, stock=25, min_stock=5, barcode="4234567890124"),
        Product(name="Tool Kit (50pc)", sku="HOME-003", category_id=categories[3].id, price=59.99, cost=28.00, stock=20, min_stock=5, barcode="4234567890125"),
        
        # Office Supplies
        Product(name="Notebook Set", sku="OFFC-001", category_id=categories[4].id, price=12.99, cost=5.00, stock=100, min_stock=25, barcode="5234567890123"),
        Product(name="Pen Pack (12)", sku="OFFC-002", category_id=categories[4].id, price=8.99, cost=3.00, stock=150, min_stock=30, barcode="5234567890124"),
        Product(name="Desk Organizer", sku="OFFC-003", category_id=categories[4].id, price=24.99, cost=10.00, stock=35, min_stock=8, barcode="5234567890125"),
        Product(name="Printer Paper (500)", sku="OFFC-004", category_id=categories[4].id, price=19.99, cost=8.00, stock=80, min_stock=20, barcode="5234567890126"),
    ]
    
    for prod in products:
        await db.products.insert_one(prod.model_dump())
        if prod.stock > 0:
            await log_inventory_movement(prod.id, prod.name, MovementType.IN, prod.stock, notes="Initial stock")
    
    # Create customers
    customers = [
        Customer(name="John Smith", email="john@example.com", phone="555-0101", address="123 Main St"),
        Customer(name="Sarah Johnson", email="sarah@example.com", phone="555-0102", address="456 Oak Ave"),
        Customer(name="Mike Davis", email="mike@example.com", phone="555-0103", address="789 Pine Rd"),
        Customer(name="Emily Brown", email="emily@example.com", phone="555-0104", address="321 Elm St"),
        Customer(name="Walk-in Customer", email="", phone="", address=""),
    ]
    
    for cust in customers:
        await db.customers.insert_one(cust.model_dump())
    
    # Create suppliers
    suppliers = [
        Supplier(name="Tech Wholesale Inc", email="orders@techwholesale.com", phone="555-1001", contact_person="Bob Wilson"),
        Supplier(name="Fashion Direct", email="supply@fashiondirect.com", phone="555-1002", contact_person="Lisa Chen"),
        Supplier(name="Food Distributors Co", email="orders@fooddist.com", phone="555-1003", contact_person="Tom Baker"),
        Supplier(name="General Supplies Ltd", email="sales@generalsupplies.com", phone="555-1004", contact_person="Amy Miller"),
    ]
    
    for sup in suppliers:
        await db.suppliers.insert_one(sup.model_dump())
    
    # Create expense categories
    expense_categories = [
        ExpenseCategory(name="Rent", color="#EF4444"),
        ExpenseCategory(name="Utilities", color="#F59E0B"),
        ExpenseCategory(name="Salaries", color="#3B82F6"),
        ExpenseCategory(name="Marketing", color="#8B5CF6"),
        ExpenseCategory(name="Supplies", color="#10B981"),
        ExpenseCategory(name="Maintenance", color="#6B7280"),
    ]
    
    for cat in expense_categories:
        await db.expense_categories.insert_one(cat.model_dump())
    
    # Create some sample expenses
    expense_data = [
        Expense(category_id=expense_categories[0].id, category_name="Rent", amount=2500, description="Monthly rent", date=datetime.utcnow().replace(day=1)),
        Expense(category_id=expense_categories[1].id, category_name="Utilities", amount=350, description="Electricity bill", date=datetime.utcnow().replace(day=5)),
        Expense(category_id=expense_categories[1].id, category_name="Utilities", amount=80, description="Internet service", date=datetime.utcnow().replace(day=10)),
    ]
    
    for exp in expense_data:
        await db.expenses.insert_one(exp.model_dump())
    
    # Initialize settings
    settings = Settings(
        business_name="My Retail Store",
        currency="USD",
        tax_rate=0.0,
        address="123 Business Ave",
        phone="555-SHOP",
        email="store@myretail.com"
    )
    await db.settings.insert_one(settings.model_dump())
    
    # Initialize counters
    await db.counters.insert_one({"_id": "invoice", "seq": 1000})
    await db.counters.insert_one({"_id": "purchase", "seq": 100})
    await db.counters.insert_one({"_id": "sku", "seq": 0})
    await db.counters.insert_one({"_id": "sale", "seq": 1000})
    
    return {
        "message": "Sample data created successfully",
        "categories": len(categories),
        "products": len(products),
        "customers": len(customers),
        "suppliers": len(suppliers),
        "expense_categories": len(expense_categories)
    }

# Root endpoint
@api_router.get("/")
async def root():
    return {"message": "Business Management API", "version": "1.0.0"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
