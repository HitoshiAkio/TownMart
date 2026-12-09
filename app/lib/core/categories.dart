const Map<String, Map<String, List<String>>> kProductCategoryCatalog = {
  'Dairy and Eggs': {
    'Milk & Cream': ['Fresh Milk', 'Evaporated Milk', 'Condensed Milk', 'All-Purpose Cream', 'Soy Milk'],
    'Eggs': ['White Eggs (Tray)', 'Brown Eggs (Dozen)', 'Salted Eggs', 'Quail Eggs'],
    'Cheese & Butter': ['Cheddar Cheese', 'Salted Butter', 'Margarine', 'Cream Cheese', 'Yogurt'],
  },
  'Pasta': {
    'Dry Pasta': ['Spaghetti', 'Elbow Macaroni', 'Penne', 'Fusilli', 'Fettuccine', 'Lasagna Sheets'],
    'Noodles': ['Instant Noodles', 'Pancit Canton', 'Rice Vermicelli (Bihon)', 'Misua', 'Egg Noodles'],
  },
  'Beverages': {
    'Water': ['Mineral Water 500ml', 'Mineral Water 1L', 'Distilled Water', 'Sparkling Water'],
    'Coffee & Tea': ['Instant Coffee 3-in-1', 'Ground Coffee', 'Green Tea Bags', 'Iced Tea Powder', 'Chocolate Drink'],
    'Juices & Sodas': ['Orange Juice', 'Apple Juice', 'Cola Soft Drink', 'Lemon-Lime Soda', 'Energy Drink'],
  },
  'Condiments & Sauces': {
    'Cooking Sauces': ['Soy Sauce', 'White Vinegar', 'Cane Vinegar', 'Fish Sauce (Patis)', 'Oyster Sauce', 'Worcestershire Sauce'],
    'Table Condiments': ['Tomato Ketchup', 'Banana Ketchup', 'Mayonnaise', 'Hot Sauce', 'Mustard', 'Spaghetti Sauce', 'Tomato Sauce'],
  },
  'Cooking Essentials': {
    'Oils & Fats': ['Vegetable Cooking Oil', 'Canola Oil', 'Olive Oil', 'Palm Oil', 'Sesame Oil'],
    'Grains & Staples': ['White Rice 5kg', 'Brown Rice 2kg', 'Iodized Salt', 'White Sugar', 'Ground Black Pepper', 'Garlic Powder', 'Bouillon Cubes'],
  },
  'Cleaning Supplies': {
    'Laundry Care': ['Laundry Detergent Powder', 'Liquid Detergent', 'Fabric Conditioner', 'Bleach', 'Bar Soap'],
    'Dishwashing': ['Dishwashing Liquid', 'Dishwashing Paste', 'Kitchen Sponge', 'Scouring Pad'],
    'Surface & Floor': ['Floor Cleaner', 'Disinfectant Spray', 'Glass Cleaner', 'Toilet Bowl Cleaner', 'Trash Bags'],
  },
  'Baby Products': {
    'Diapers & Wipes': ['Baby Diapers (Small)', 'Baby Diapers (Medium)', 'Baby Diapers (Large)', 'Unscented Baby Wipes'],
    'Baby Food & Formula': ['Infant Milk Formula', 'Baby Cereal', 'Fruit Puree Pouch'],
    'Baby Care': ['Baby Powder', 'Baby Lotion', 'Baby Shampoo', 'Baby Wash', 'Cotton Balls'],
  },
  'Baking Supplies': {
    'Flours & Mixes': ['All-Purpose Flour', 'Cake Flour', 'Bread Flour', 'Pancake Mix', 'Cornstarch'],
    'Leavening & Flavoring': ['Baking Powder', 'Baking Soda', 'Active Dry Yeast', 'Vanilla Extract', 'Cocoa Powder'],
    'Sweeteners & Add-ins': ['Brown Sugar', 'Powdered Sugar', 'Chocolate Chips', 'Sprinkles', 'Condensed Milk'],
  },
  'Health and Wellness': {
    'Vitamins & Supplements': ['Vitamin C Tablets', 'Multivitamins', 'Electrolyte Powder'],
    'Personal Hygiene': ['Rubbing Alcohol 70%', 'Hand Sanitizer', 'Face Masks', 'Cotton Buds', 'Facial Tissue', 'Toothpaste', 'Bath Soap'],
    'First Aid & Relief': ['Adhesive Bandages', 'Antiseptic Solution', 'Pain Relief Balm', 'Gauze Pads'],
  },
  'Other': {
    'General Merchandise': ['AA Batteries', 'LED Light Bulb', 'Packaging Tape', 'Plastic Cups', 'Paper Plates', 'Miscellaneous Item'],
  },
};

final List<String> kProductCategories = kProductCategoryCatalog.keys.toList(growable: false);

bool isOtherCategory(String? category) =>
    (category ?? '').trim().toLowerCase() == 'other';
