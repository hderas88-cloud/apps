#!/usr/bin/env python3
"""
Comprehensive Backend API Testing for Business Management System
Tests all CRUD operations, business logic, and critical user scenarios
"""

import requests
import json
import uuid
from datetime import datetime, timedelta
import time

# Configuration
BASE_URL = "https://retail-hub-565.preview.emergentagent.com/api"
TIMEOUT = 30

class TestResults:
    def __init__(self):
        self.passed = 0
        self.failed = 0
        self.tests = []
    
    def add_test(self, name, status, message="", response_data=None):
        self.tests.append({
            "name": name,
            "status": status,
            "message": message,
            "response_data": response_data
        })
        if status:
            self.passed += 1
        else:
            self.failed += 1
    
    def print_summary(self):
        print(f"\n{'='*60}")
        print(f"TEST SUMMARY")
        print(f"{'='*60}")
        print(f"Total Tests: {self.passed + self.failed}")
        print(f"Passed: {self.passed}")
        print(f"Failed: {self.failed}")
        print(f"Success Rate: {(self.passed / (self.passed + self.failed) * 100):.1f}%")
        
        if self.failed > 0:
            print(f"\n{'='*60}")
            print("FAILED TESTS:")
            print(f"{'='*60}")
            for test in self.tests:
                if not test["status"]:
                    print(f"❌ {test['name']}: {test['message']}")

def make_request(method, endpoint, data=None, params=None):
    """Helper function to make API requests with proper error handling"""
    url = f"{BASE_URL}{endpoint}"
    headers = {'Content-Type': 'application/json'}
    
    try:
        if method.upper() == 'GET':
            response = requests.get(url, params=params, headers=headers, timeout=TIMEOUT)
        elif method.upper() == 'POST':
            response = requests.post(url, json=data, headers=headers, timeout=TIMEOUT)
        elif method.upper() == 'PUT':
            response = requests.put(url, json=data, headers=headers, timeout=TIMEOUT)
        elif method.upper() == 'DELETE':
            response = requests.delete(url, headers=headers, timeout=TIMEOUT)
        else:
            return None, f"Unsupported method: {method}"
        
        return response, None
    except requests.exceptions.Timeout:
        return None, f"Request timeout after {TIMEOUT}s"
    except requests.exceptions.ConnectionError:
        return None, f"Connection error to {url}"
    except Exception as e:
        return None, f"Request error: {str(e)}"

def test_api_connection(results):
    """Test basic API connectivity"""
    print("Testing API Connection...")
    
    response, error = make_request('GET', '/')
    if error:
        results.add_test("API Connection", False, error)
        return False
    
    if response.status_code == 200:
        data = response.json()
        results.add_test("API Connection", True, f"API Version: {data.get('version', 'Unknown')}")
        return True
    else:
        results.add_test("API Connection", False, f"HTTP {response.status_code}: {response.text}")
        return False

def setup_test_data(results):
    """Setup initial test data by calling seed-data endpoint"""
    print("Setting up test data...")
    
    response, error = make_request('POST', '/seed-data')
    if error:
        results.add_test("Seed Data Setup", False, error)
        return False
    
    if response.status_code == 200:
        data = response.json()
        results.add_test("Seed Data Setup", True, f"Created: {data.get('products', 0)} products, {data.get('categories', 0)} categories")
        return True
    else:
        results.add_test("Seed Data Setup", False, f"HTTP {response.status_code}: {response.text}")
        return False

def test_categories_api(results):
    """Test Categories CRUD operations"""
    print("Testing Categories API...")
    category_id = None
    
    # Test GET categories
    response, error = make_request('GET', '/categories')
    if error:
        results.add_test("GET Categories", False, error)
    elif response.status_code == 200:
        categories = response.json()
        results.add_test("GET Categories", True, f"Retrieved {len(categories)} categories")
    else:
        results.add_test("GET Categories", False, f"HTTP {response.status_code}")
    
    # Test POST category
    category_data = {
        "name": "Test Electronics",
        "description": "Test category for electronics",
        "color": "#FF5722",
        "icon": "laptop"
    }
    
    response, error = make_request('POST', '/categories', category_data)
    if error:
        results.add_test("POST Category", False, error)
    elif response.status_code == 200:
        category = response.json()
        category_id = category['id']
        results.add_test("POST Category", True, f"Created category: {category['name']}")
    else:
        results.add_test("POST Category", False, f"HTTP {response.status_code}: {response.text}")
    
    # Test PUT category (update)
    if category_id:
        update_data = {
            "name": "Updated Test Electronics",
            "description": "Updated test category",
            "color": "#FF9800",
            "icon": "desktop"
        }
        
        response, error = make_request('PUT', f'/categories/{category_id}', update_data)
        if error:
            results.add_test("PUT Category", False, error)
        elif response.status_code == 200:
            results.add_test("PUT Category", True, "Category updated successfully")
        else:
            results.add_test("PUT Category", False, f"HTTP {response.status_code}: {response.text}")
    
    # Test DELETE category
    if category_id:
        response, error = make_request('DELETE', f'/categories/{category_id}')
        if error:
            results.add_test("DELETE Category", False, error)
        elif response.status_code == 200:
            results.add_test("DELETE Category", True, "Category deleted successfully")
        else:
            results.add_test("DELETE Category", False, f"HTTP {response.status_code}: {response.text}")

def test_products_api(results):
    """Test Products CRUD operations with advanced features"""
    print("Testing Products API...")
    product_id = None
    
    # First, get categories for testing
    response, error = make_request('GET', '/categories')
    category_id = None
    if not error and response.status_code == 200:
        categories = response.json()
        if categories:
            category_id = categories[0]['id']
    
    # Test GET products (no filters)
    response, error = make_request('GET', '/products')
    if error:
        results.add_test("GET Products", False, error)
    elif response.status_code == 200:
        products = response.json()
        results.add_test("GET Products", True, f"Retrieved {len(products)} products")
    else:
        results.add_test("GET Products", False, f"HTTP {response.status_code}")
    
    # Test GET products with filters
    if category_id:
        response, error = make_request('GET', '/products', params={'category_id': category_id})
        if error:
            results.add_test("GET Products (Category Filter)", False, error)
        elif response.status_code == 200:
            filtered_products = response.json()
            results.add_test("GET Products (Category Filter)", True, f"Filtered to {len(filtered_products)} products")
        else:
            results.add_test("GET Products (Category Filter)", False, f"HTTP {response.status_code}")
    
    # Test GET products (search)
    response, error = make_request('GET', '/products', params={'search': 'mouse'})
    if error:
        results.add_test("GET Products (Search)", False, error)
    elif response.status_code == 200:
        search_results = response.json()
        results.add_test("GET Products (Search)", True, f"Search returned {len(search_results)} products")
    else:
        results.add_test("GET Products (Search)", False, f"HTTP {response.status_code}")
    
    # Test GET products (low stock)
    response, error = make_request('GET', '/products', params={'low_stock': True})
    if error:
        results.add_test("GET Products (Low Stock)", False, error)
    elif response.status_code == 200:
        low_stock = response.json()
        results.add_test("GET Products (Low Stock)", True, f"Found {len(low_stock)} low stock items")
    else:
        results.add_test("GET Products (Low Stock)", False, f"HTTP {response.status_code}")
    
    # Test POST product
    product_data = {
        "name": "Test Gaming Mouse",
        "sku": f"TEST-MOUSE-{int(time.time())}",
        "category_id": category_id,
        "description": "High-performance gaming mouse",
        "price": 79.99,
        "cost": 35.00,
        "stock": 25,
        "min_stock": 5,
        "barcode": f"TEST{int(time.time())}",
        "is_active": True
    }
    
    response, error = make_request('POST', '/products', product_data)
    if error:
        results.add_test("POST Product", False, error)
    elif response.status_code == 200:
        product = response.json()
        product_id = product['id']
        results.add_test("POST Product", True, f"Created product: {product['name']} with ID: {product_id}")
    else:
        results.add_test("POST Product", False, f"HTTP {response.status_code}: {response.text}")
    
    # Test GET single product
    if product_id:
        response, error = make_request('GET', f'/products/{product_id}')
        if error:
            results.add_test("GET Single Product", False, error)
        elif response.status_code == 200:
            product = response.json()
            results.add_test("GET Single Product", True, f"Retrieved product: {product['name']}")
        else:
            results.add_test("GET Single Product", False, f"HTTP {response.status_code}")
    
    # Test GET product by barcode
    if product_id:
        response, error = make_request('GET', f'/products/barcode/{product_data["barcode"]}')
        if error:
            results.add_test("GET Product by Barcode", False, error)
        elif response.status_code == 200:
            product = response.json()
            results.add_test("GET Product by Barcode", True, f"Found product by barcode: {product['name']}")
        else:
            results.add_test("GET Product by Barcode", False, f"HTTP {response.status_code}")
    
    # Test stock adjustment
    if product_id:
        response, error = make_request('POST', f'/products/{product_id}/adjust-stock?quantity=10&notes=Test stock increase')
        if error:
            results.add_test("Adjust Stock", False, error)
        elif response.status_code == 200:
            stock_result = response.json()
            results.add_test("Adjust Stock", True, f"New stock level: {stock_result['new_stock']}")
        else:
            results.add_test("Adjust Stock", False, f"HTTP {response.status_code}: {response.text}")
    
    # Test PUT product (update)
    if product_id:
        update_data = {
            "name": "Updated Gaming Mouse Pro",
            "sku": product_data["sku"],
            "category_id": category_id,
            "description": "Professional gaming mouse with RGB",
            "price": 89.99,
            "cost": 40.00,
            "stock": 35,
            "min_stock": 8,
            "is_active": True
        }
        
        response, error = make_request('PUT', f'/products/{product_id}', update_data)
        if error:
            results.add_test("PUT Product", False, error)
        elif response.status_code == 200:
            results.add_test("PUT Product", True, "Product updated successfully")
        else:
            results.add_test("PUT Product", False, f"HTTP {response.status_code}: {response.text}")
    
    return product_id  # Return for use in other tests

def test_customers_api(results):
    """Test Customers CRUD operations"""
    print("Testing Customers API...")
    customer_id = None
    
    # Test GET customers
    response, error = make_request('GET', '/customers')
    if error:
        results.add_test("GET Customers", False, error)
    elif response.status_code == 200:
        customers = response.json()
        results.add_test("GET Customers", True, f"Retrieved {len(customers)} customers")
    else:
        results.add_test("GET Customers", False, f"HTTP {response.status_code}")
    
    # Test POST customer
    customer_data = {
        "name": "Test Customer Jane",
        "email": "jane.test@example.com",
        "phone": "555-TEST-01",
        "address": "123 Test Street, Test City",
        "notes": "Test customer for API testing"
    }
    
    response, error = make_request('POST', '/customers', customer_data)
    if error:
        results.add_test("POST Customer", False, error)
    elif response.status_code == 200:
        customer = response.json()
        customer_id = customer['id']
        results.add_test("POST Customer", True, f"Created customer: {customer['name']}")
    else:
        results.add_test("POST Customer", False, f"HTTP {response.status_code}: {response.text}")
    
    # Test GET single customer
    if customer_id:
        response, error = make_request('GET', f'/customers/{customer_id}')
        if error:
            results.add_test("GET Single Customer", False, error)
        elif response.status_code == 200:
            customer = response.json()
            results.add_test("GET Single Customer", True, f"Retrieved customer: {customer['name']}")
        else:
            results.add_test("GET Single Customer", False, f"HTTP {response.status_code}")
    
    # Test PUT customer (update)
    if customer_id:
        update_data = {
            "name": "Updated Test Customer Jane",
            "email": "jane.updated@example.com",
            "phone": "555-TEST-02",
            "address": "456 Updated Street, New City",
            "notes": "Updated customer information"
        }
        
        response, error = make_request('PUT', f'/customers/{customer_id}', update_data)
        if error:
            results.add_test("PUT Customer", False, error)
        elif response.status_code == 200:
            results.add_test("PUT Customer", True, "Customer updated successfully")
        else:
            results.add_test("PUT Customer", False, f"HTTP {response.status_code}: {response.text}")
    
    return customer_id  # Return for use in sales tests

def test_suppliers_api(results):
    """Test Suppliers CRUD operations"""
    print("Testing Suppliers API...")
    supplier_id = None
    
    # Test GET suppliers
    response, error = make_request('GET', '/suppliers')
    if error:
        results.add_test("GET Suppliers", False, error)
    elif response.status_code == 200:
        suppliers = response.json()
        results.add_test("GET Suppliers", True, f"Retrieved {len(suppliers)} suppliers")
    else:
        results.add_test("GET Suppliers", False, f"HTTP {response.status_code}")
    
    # Test POST supplier
    supplier_data = {
        "name": "Test Tech Supplier Inc",
        "email": "sales@testtechsupplier.com",
        "phone": "555-SUPPLY-1",
        "address": "789 Supplier Blvd, Supply City",
        "contact_person": "Alex Johnson",
        "notes": "Test supplier for API testing"
    }
    
    response, error = make_request('POST', '/suppliers', supplier_data)
    if error:
        results.add_test("POST Supplier", False, error)
    elif response.status_code == 200:
        supplier = response.json()
        supplier_id = supplier['id']
        results.add_test("POST Supplier", True, f"Created supplier: {supplier['name']}")
    else:
        results.add_test("POST Supplier", False, f"HTTP {response.status_code}: {response.text}")
    
    # Test PUT supplier (update)
    if supplier_id:
        update_data = {
            "name": "Updated Test Tech Supplier Inc",
            "email": "orders@testtechsupplier.com",
            "phone": "555-SUPPLY-2",
            "address": "456 Updated Supplier Ave",
            "contact_person": "Sarah Wilson",
            "notes": "Updated supplier information"
        }
        
        response, error = make_request('PUT', f'/suppliers/{supplier_id}', update_data)
        if error:
            results.add_test("PUT Supplier", False, error)
        elif response.status_code == 200:
            results.add_test("PUT Supplier", True, "Supplier updated successfully")
        else:
            results.add_test("PUT Supplier", False, f"HTTP {response.status_code}: {response.text}")
    
    return supplier_id

def test_sales_api(results, customer_id=None):
    """Test Sales/POS API with stock reduction verification"""
    print("Testing Sales/POS API...")
    
    # First, get a product to use in the sale
    response, error = make_request('GET', '/products')
    if error or response.status_code != 200:
        results.add_test("Sales API Setup", False, "Could not retrieve products for sales test")
        return None
    
    products = response.json()
    if not products:
        results.add_test("Sales API Setup", False, "No products available for sales test")
        return None
    
    # Find a product with sufficient stock
    test_product = None
    for product in products:
        if product['stock'] >= 3:  # Need at least 3 in stock for test
            test_product = product
            break
    
    if not test_product:
        results.add_test("Sales API Setup", False, "No products with sufficient stock for sales test")
        return None
    
    # Record initial stock level
    initial_stock = test_product['stock']
    sale_quantity = 2
    
    # Test POST sale
    sale_data = {
        "items": [
            {
                "product_id": test_product['id'],
                "product_name": test_product['name'],
                "quantity": sale_quantity,
                "price": test_product['price'],
                "cost": test_product['cost'],
                "subtotal": test_product['price'] * sale_quantity
            }
        ],
        "customer_id": customer_id,
        "subtotal": test_product['price'] * sale_quantity,
        "tax_rate": 0.08,
        "tax_amount": test_product['price'] * sale_quantity * 0.08,
        "discount": 0,
        "total": (test_product['price'] * sale_quantity) * 1.08,
        "payment_method": "cash",
        "notes": "Test sale transaction"
    }
    
    response, error = make_request('POST', '/sales', sale_data)
    sale_id = None
    if error:
        results.add_test("POST Sale", False, error)
    elif response.status_code == 200:
        sale = response.json()
        sale_id = sale['id']
        invoice_num = sale.get('invoice_number', 'N/A')
        results.add_test("POST Sale", True, f"Created sale {invoice_num} with ID: {sale_id}")
        
        # Verify stock reduction
        time.sleep(1)  # Brief delay to ensure database update
        response, error = make_request('GET', f'/products/{test_product["id"]}')
        if not error and response.status_code == 200:
            updated_product = response.json()
            expected_stock = initial_stock - sale_quantity
            actual_stock = updated_product['stock']
            
            if actual_stock == expected_stock:
                results.add_test("Stock Reduction Verification", True, 
                               f"Stock correctly reduced from {initial_stock} to {actual_stock}")
            else:
                results.add_test("Stock Reduction Verification", False,
                               f"Expected stock {expected_stock}, got {actual_stock}")
        else:
            results.add_test("Stock Reduction Verification", False, "Could not verify stock reduction")
    else:
        results.add_test("POST Sale", False, f"HTTP {response.status_code}: {response.text}")
    
    # Test GET sales
    response, error = make_request('GET', '/sales')
    if error:
        results.add_test("GET Sales", False, error)
    elif response.status_code == 200:
        sales = response.json()
        results.add_test("GET Sales", True, f"Retrieved {len(sales)} sales")
    else:
        results.add_test("GET Sales", False, f"HTTP {response.status_code}")
    
    # Test GET single sale
    if sale_id:
        response, error = make_request('GET', f'/sales/{sale_id}')
        if error:
            results.add_test("GET Single Sale", False, error)
        elif response.status_code == 200:
            sale = response.json()
            results.add_test("GET Single Sale", True, f"Retrieved sale: {sale['invoice_number']}")
        else:
            results.add_test("GET Single Sale", False, f"HTTP {response.status_code}")
    
    return sale_id

def test_invoices_api(results, customer_id=None):
    """Test Invoices API with payment processing"""
    print("Testing Invoices API...")
    
    # Get a product for the invoice
    response, error = make_request('GET', '/products')
    if error or response.status_code != 200 or not response.json():
        results.add_test("Invoices API Setup", False, "Could not retrieve products for invoice test")
        return None
    
    product = response.json()[0]
    
    # Test POST invoice
    invoice_data = {
        "customer_id": customer_id,
        "customer_name": "Test Customer" if customer_id else "Walk-in Customer",
        "items": [
            {
                "product_id": product['id'],
                "product_name": product['name'],
                "quantity": 1,
                "price": product['price'],
                "cost": product['cost'],
                "subtotal": product['price']
            }
        ],
        "subtotal": product['price'],
        "tax_rate": 0.05,
        "tax_amount": product['price'] * 0.05,
        "discount": 0,
        "total": product['price'] * 1.05,
        "status": "pending",
        "notes": "Test invoice"
    }
    
    response, error = make_request('POST', '/invoices', invoice_data)
    invoice_id = None
    if error:
        results.add_test("POST Invoice", False, error)
    elif response.status_code == 200:
        invoice = response.json()
        invoice_id = invoice['id']
        results.add_test("POST Invoice", True, f"Created invoice: {invoice['invoice_number']}")
    else:
        results.add_test("POST Invoice", False, f"HTTP {response.status_code}: {response.text}")
    
    # Test GET invoices
    response, error = make_request('GET', '/invoices')
    if error:
        results.add_test("GET Invoices", False, error)
    elif response.status_code == 200:
        invoices = response.json()
        results.add_test("GET Invoices", True, f"Retrieved {len(invoices)} invoices")
    else:
        results.add_test("GET Invoices", False, f"HTTP {response.status_code}")
    
    # Test invoice payment
    if invoice_id:
        response, error = make_request('PUT', f'/invoices/{invoice_id}/pay?payment_method=cash')
        if error:
            results.add_test("Pay Invoice", False, error)
        elif response.status_code == 200:
            results.add_test("Pay Invoice", True, "Invoice paid successfully")
        else:
            results.add_test("Pay Invoice", False, f"HTTP {response.status_code}: {response.text}")
    
    return invoice_id

def test_dashboard_api(results):
    """Test Dashboard Stats API"""
    print("Testing Dashboard API...")
    
    response, error = make_request('GET', '/dashboard/stats')
    if error:
        results.add_test("Dashboard Stats", False, error)
    elif response.status_code == 200:
        stats = response.json()
        required_fields = ['today_sales', 'monthly_sales', 'monthly_profit', 'low_stock_count', 'total_products']
        missing_fields = [field for field in required_fields if field not in stats]
        
        if missing_fields:
            results.add_test("Dashboard Stats", False, f"Missing fields: {missing_fields}")
        else:
            results.add_test("Dashboard Stats", True, 
                           f"Retrieved stats: {stats['total_products']} products, "
                           f"{stats['low_stock_count']} low stock items, "
                           f"${stats['today_sales']:.2f} today sales")
    else:
        results.add_test("Dashboard Stats", False, f"HTTP {response.status_code}: {response.text}")

def test_reports_api(results):
    """Test Reports API"""
    print("Testing Reports API...")
    
    # Test Sales Report
    response, error = make_request('GET', '/reports/sales')
    if error:
        results.add_test("Sales Report", False, error)
    elif response.status_code == 200:
        report = response.json()
        required_fields = ['total_sales', 'total_transactions', 'sales_by_date', 'best_sellers']
        missing_fields = [field for field in required_fields if field not in report]
        
        if missing_fields:
            results.add_test("Sales Report", False, f"Missing fields: {missing_fields}")
        else:
            results.add_test("Sales Report", True, 
                           f"Sales report: ${report['total_sales']:.2f} total, "
                           f"{report['total_transactions']} transactions")
    else:
        results.add_test("Sales Report", False, f"HTTP {response.status_code}: {response.text}")
    
    # Test Profit/Loss Report
    response, error = make_request('GET', '/reports/profit-loss')
    if error:
        results.add_test("Profit/Loss Report", False, error)
    elif response.status_code == 200:
        report = response.json()
        required_fields = ['revenue', 'cost_of_goods', 'gross_profit', 'expenses', 'net_profit']
        missing_fields = [field for field in required_fields if field not in report]
        
        if missing_fields:
            results.add_test("Profit/Loss Report", False, f"Missing fields: {missing_fields}")
        else:
            results.add_test("Profit/Loss Report", True,
                           f"P&L report: ${report['revenue']:.2f} revenue, "
                           f"${report['net_profit']:.2f} net profit")
    else:
        results.add_test("Profit/Loss Report", False, f"HTTP {response.status_code}: {response.text}")
    
    # Test Inventory Report
    response, error = make_request('GET', '/reports/inventory')
    if error:
        results.add_test("Inventory Report", False, error)
    elif response.status_code == 200:
        report = response.json()
        required_fields = ['total_products', 'total_stock_value', 'low_stock_count', 'out_of_stock_count']
        missing_fields = [field for field in required_fields if field not in report]
        
        if missing_fields:
            results.add_test("Inventory Report", False, f"Missing fields: {missing_fields}")
        else:
            results.add_test("Inventory Report", True,
                           f"Inventory: {report['total_products']} products, "
                           f"${report['total_stock_value']:.2f} value, "
                           f"{report['low_stock_count']} low stock")
    else:
        results.add_test("Inventory Report", False, f"HTTP {response.status_code}: {response.text}")

def run_comprehensive_tests():
    """Run all API tests"""
    results = TestResults()
    
    print("=" * 60)
    print("BUSINESS MANAGEMENT API COMPREHENSIVE TESTING")
    print("=" * 60)
    print(f"Testing against: {BASE_URL}")
    print(f"Started at: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print()
    
    # Test API connection first
    if not test_api_connection(results):
        print("❌ API connection failed. Aborting tests.")
        results.print_summary()
        return results
    
    # Setup test data
    setup_test_data(results)
    
    # Run all API tests
    test_categories_api(results)
    product_id = test_products_api(results)
    customer_id = test_customers_api(results)
    supplier_id = test_suppliers_api(results)
    
    # Test business logic APIs
    test_sales_api(results, customer_id)
    test_invoices_api(results, customer_id)
    test_dashboard_api(results)
    test_reports_api(results)
    
    # Print final results
    results.print_summary()
    return results

if __name__ == "__main__":
    results = run_comprehensive_tests()
    
    # Exit with appropriate code
    exit_code = 0 if results.failed == 0 else 1
    exit(exit_code)