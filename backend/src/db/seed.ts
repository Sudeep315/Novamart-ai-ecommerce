import bcrypt from 'bcryptjs';
import { getDb } from '../config/db';

export async function seedDatabase() {
  const db = getDb();

  const existingUsers = await db.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM users');
  if (Number(existingUsers.rows[0]?.count || 0) > 0) {
    return;
  }

  console.log('[Seed] Populating initial PostgreSQL dataset...');

  const adminHash = await bcrypt.hash('admin123', 10);
  const userHash = await bcrypt.hash('customer123', 10);

  await db.query(
    `INSERT INTO users (id, name, email, password_hash, role, avatar_color)
     VALUES
       ($1, $2, $3, $4, 'admin', '#8b5cf6'),
       ($5, $6, $7, $8, 'customer', '#06b6d4')`,
    [
      'usr_admin_01',
      'Aarav Mehta (Admin)',
      'admin@novamart.ai',
      adminHash,
      'usr_cust_01',
      'Priya Sharma',
      'priya@novamart.ai',
      userHash,
    ]
  );

  const categories = [
    ['cat_audio', 'Audio & Sound', 'audio', 'Studio headphones, spatial earbuds, and hi-fi speakers', 'Headphones'],
    ['cat_workspace', 'Workspace & Tech', 'workspace', 'Mechanical keyboards, monitors, docks, and ergonomic gear', 'Laptop'],
    ['cat_wearables', 'Smart Wearables', 'wearables', 'AI fitness watches, smart rings, and health trackers', 'Watch'],
    ['cat_smarthome', 'Smart Living', 'smart-home', 'Ambient lighting, air purifiers, and voice hubs', 'Home'],
    ['cat_travel', 'Travel & Carry', 'travel', 'Modular tech backpacks, GaN chargers, and travel kits', 'Backpack'],
  ];

  for (const [id, name, slug, description, icon] of categories) {
    await db.query(
      `INSERT INTO categories (id, name, slug, description, icon) VALUES ($1, $2, $3, $4, $5)`,
      [id, name, slug, description, icon]
    );
  }

  const products = [
    {
      id: 'prod_01',
      title: 'AeroPulse ANC Studio Headphones',
      slug: 'aeropulse-anc-studio-headphones',
      description:
        'Flagship hybrid active noise-cancelling over-ear headphones with 40mm beryllium drivers, spatial audio, multipoint Bluetooth 5.4, and 45-hour battery life for flights and focus sessions.',
      category_id: 'cat_audio',
      brand: 'SoundCraft',
      price: 4999,
      original_price: 7499,
      stock: 34,
      image_url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80',
      tags: ['wireless', 'anc', 'headphones', 'travel', 'bluetooth', 'studio'],
      specs: { Driver: '40mm Beryllium', Battery: '45 Hours', Connectivity: 'Bluetooth 5.4 + USB-C', Weight: '245g' },
      rating: 4.85,
      review_count: 3,
      sales_count: 142,
      featured: true,
    },
    {
      id: 'prod_02',
      title: 'KeyForge Pro 75% Mechanical Keyboard',
      slug: 'keyforge-pro-75-mechanical-keyboard',
      description:
        'Gasket-mounted CNC aluminum wireless mechanical keyboard with hot-swappable tactile switches, PBT keycaps, rotary media knob, and triple-mode wireless for minimalist desk setups.',
      category_id: 'cat_workspace',
      brand: 'KeyForge',
      price: 5799,
      original_price: 6999,
      stock: 4,
      image_url: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=800&q=80',
      tags: ['keyboard', 'mechanical', 'wireless', 'desk', 'workspace', 'ergonomic'],
      specs: { Layout: '75% Compact', Mount: 'Poron Gasket', Switches: 'Hot-Swap Tactile', Battery: '4000mAh' },
      rating: 4.78,
      review_count: 2,
      sales_count: 98,
      featured: true,
    },
    {
      id: 'prod_03',
      title: 'StridePro AMOLED GPS Smartwatch',
      slug: 'stridepro-amoled-gps-smartwatch',
      description:
        'Ultra-bright 1.43" AMOLED fitness smartwatch featuring dual-band GPS, continuous SpO2 & HRV recovery coaching, 5ATM waterproofing, and 14-day endurance for runners and athletes.',
      category_id: 'cat_wearables',
      brand: 'PulseGear',
      price: 3499,
      original_price: 5499,
      stock: 62,
      image_url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80',
      tags: ['smartwatch', 'fitness', 'running', 'gps', 'health', 'wearable'],
      specs: { Display: '1.43" AMOLED 60Hz', GPS: 'Dual-Band L1+L5', WaterResistance: '5ATM', Battery: '14 Days' },
      rating: 4.65,
      review_count: 2,
      sales_count: 22,
      featured: true,
    },
    {
      id: 'prod_04',
      title: 'SonicPods Air Spatial Earbuds',
      slug: 'sonicpods-air-spatial-earbuds',
      description:
        'Featherlight ANC true wireless earbuds with adaptive transparency, AI call-noise isolation, wireless charging case, and IPX5 sweat resistance.',
      category_id: 'cat_audio',
      brand: 'SoundCraft',
      price: 2499,
      original_price: 3999,
      stock: 48,
      image_url: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=800&q=80',
      tags: ['earbuds', 'wireless', 'anc', 'gym', 'running', 'budget'],
      specs: { Playtime: '32 Hours Total', ANC: '42dB Hybrid', Rating: 'IPX5 Sweatproof', Charging: 'USB-C & Qi' },
      rating: 4.6,
      review_count: 2,
      sales_count: 115,
      featured: false,
    },
    {
      id: 'prod_05',
      title: 'LuminaBar Pro Monitor Light & Webcam Hub',
      slug: 'luminabar-pro-monitor-light',
      description:
        'Asymmetric eye-care LED monitor light bar with wireless desk puck dimmer, CRI 97+ true color rendering, and zero screen glare for late-night coding or design.',
      category_id: 'cat_workspace',
      brand: 'Lumina',
      price: 2199,
      original_price: 2999,
      stock: 29,
      image_url: 'https://images.unsplash.com/photo-1593640408182-31c70c8268f5?auto=format&fit=crop&w=800&q=80',
      tags: ['desk', 'lamp', 'monitor', 'workspace', 'minimalist', 'lighting'],
      specs: { ColorAccuracy: 'CRI 97+', ColorTemp: '2700K - 6500K', Control: 'Wireless Rotary Puck', Power: 'USB-C' },
      rating: 4.72,
      review_count: 1,
      sales_count: 74,
      featured: false,
    },
    {
      id: 'prod_06',
      title: 'VoltCore 100W GaN 4-Port Travel Charger',
      slug: 'voltcore-100w-gan-charger',
      description:
        'Pocket-sized 100W Gallium Nitride fast charger with 3x USB-C PD 3.1 + 1x USB-A ports, powering a laptop, tablet, and phone simultaneously with smart thermal guard.',
      category_id: 'cat_travel',
      brand: 'VoltCore',
      price: 1899,
      original_price: 2799,
      stock: 70,
      image_url: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=800&q=80',
      tags: ['charger', 'gan', 'usb-c', 'travel', 'laptop', 'fast-charge'],
      specs: { Output: '100W Max PD 3.1', Ports: '3x USB-C, 1x USB-A', Safety: 'GaN Thermal Shield', Weight: '185g' },
      rating: 4.8,
      review_count: 1,
      sales_count: 165,
      featured: false,
    },
    {
      id: 'prod_07',
      title: 'NomadTech 24L Weatherproof Backpack',
      slug: 'nomadtech-24l-weatherproof-backpack',
      description:
        'Sleek ballistic nylon commuter & travel backpack with suspended 16" laptop vault, magnetic fidlock sternum strap, hidden passport pocket, and luggage pass-through.',
      category_id: 'cat_travel',
      brand: 'NomadTech',
      price: 3899,
      original_price: 4999,
      stock: 19,
      image_url: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80',
      tags: ['backpack', 'travel', 'laptop', 'commuter', 'waterproof'],
      specs: { Capacity: '24 Liters', LaptopFit: 'Up to 16-inch', Material: '1680D Ballistic Nylon', Zippers: 'YKK AquaGuard' },
      rating: 4.75,
      review_count: 1,
      sales_count: 68,
      featured: true,
    },
    {
      id: 'prod_08',
      title: 'AuraMist Smart HEPA Air Purifier',
      slug: 'auramist-smart-hepa-air-purifier',
      description:
        'Whisper-quiet H13 True HEPA air purifier with laser PM2.5 sensor, auto sleep mode (21dB), and app-connected air quality telemetry for bedrooms and studios.',
      category_id: 'cat_smarthome',
      brand: 'AuraHome',
      price: 6499,
      original_price: 8999,
      stock: 58,
      image_url: 'https://images.unsplash.com/photo-1585771724684-38269d6639fd?auto=format&fit=crop&w=800&q=80',
      tags: ['smart-home', 'purifier', 'hepa', 'bedroom', 'clean-air'],
      specs: { Filter: 'H13 True HEPA + Carbon', Coverage: '420 sq. ft.', Noise: '21dB Sleep Mode', Sensor: 'Laser PM2.5' },
      rating: 4.55,
      review_count: 1,
      sales_count: 18,
      featured: false,
    },
    {
      id: 'prod_09',
      title: 'ErgoGlide Vertical Wireless Mouse',
      slug: 'ergoglide-vertical-wireless-mouse',
      description:
        '57-degree ergonomic vertical mouse engineered to eliminate wrist pronation, featuring an 8000 DPI darkfield sensor, silent clicks, and USB-C quick recharge.',
      category_id: 'cat_workspace',
      brand: 'KeyForge',
      price: 1699,
      original_price: 2499,
      stock: 41,
      image_url: 'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&w=800&q=80',
      tags: ['mouse', 'ergonomic', 'wireless', 'desk', 'workspace', 'budget'],
      specs: { Sensor: '8000 DPI Optical', Angle: '57° Ergonomic', MultiDevice: '3 Channels', Battery: '70 Days' },
      rating: 4.62,
      review_count: 1,
      sales_count: 89,
      featured: false,
    },
    {
      id: 'prod_10',
      title: 'PrismGlow RGBW Smart Ambient Lamp',
      slug: 'prismglow-smart-ambient-lamp',
      description:
        'Matte frosted glass smart table lamp supporting 16 million Matter-compatible colors, circadian sunrise alarms, and music-reactive studio scenes.',
      category_id: 'cat_smarthome',
      brand: 'Lumina',
      price: 2799,
      original_price: 3699,
      stock: 3,
      image_url: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=80',
      tags: ['lamp', 'smart-home', 'rgb', 'ambient', 'desk', 'gift'],
      specs: { Protocol: 'Wi-Fi + Matter', Brightness: '800 Lumens', Modes: 'Circadian + Music Sync', Finish: 'Anodized Aluminum' },
      rating: 4.82,
      review_count: 1,
      sales_count: 77,
      featured: false,
    },
    {
      id: 'prod_11',
      title: 'VitalRing Gen 2 Titanium Health Ring',
      slug: 'vitalring-gen2-titanium-health-ring',
      description:
        'Grade-5 titanium smart ring weighing just 3 grams that tracks deep sleep stages, resting heart rate, skin temperature trends, and daily readiness score.',
      category_id: 'cat_wearables',
      brand: 'PulseGear',
      price: 8999,
      original_price: 11999,
      stock: 15,
      image_url: 'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=800&q=80',
      tags: ['smart-ring', 'wearable', 'sleep', 'titanium', 'health', 'fitness'],
      specs: { Material: 'Grade-5 Titanium', Weight: '3.0g', WaterResistance: '100m', Battery: '7 Days' },
      rating: 4.9,
      review_count: 1,
      sales_count: 54,
      featured: true,
    },
    {
      id: 'prod_12',
      title: 'DockMaster 11-in-1 Thunderbolt USB-C Hub',
      slug: 'dockmaster-11-in-1-usbc-hub',
      description:
        'Machined aluminum 11-in-1 desktop hub offering dual 4K 60Hz HDMI, 100W PD pass-through, Gigabit Ethernet, SD 4.0 UHS-II reader, and 10Gbps USB-A/C.',
      category_id: 'cat_workspace',
      brand: 'VoltCore',
      price: 2999,
      original_price: 4299,
      stock: 37,
      image_url: 'https://images.unsplash.com/photo-1625842268584-8f3296236761?auto=format&fit=crop&w=800&q=80',
      tags: ['hub', 'dock', 'usb-c', 'workspace', 'desk', 'laptop'],
      specs: { Display: 'Dual 4K@60Hz', PowerDelivery: '100W Pass-Through', Ethernet: '1Gbps RJ45', DataSpeed: '10Gbps' },
      rating: 4.7,
      review_count: 1,
      sales_count: 63,
      featured: false,
    },
  ];

  for (const p of products) {
    await db.query(
      `INSERT INTO products (
        id, title, slug, description, category_id, brand, price, original_price,
        stock, image_url, gallery, tags, specs, rating, review_count, sales_count, featured
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13::jsonb,$14,$15,$16,$17)`,
      [
        p.id,
        p.title,
        p.slug,
        p.description,
        p.category_id,
        p.brand,
        p.price,
        p.original_price,
        p.stock,
        p.image_url,
        JSON.stringify([p.image_url]),
        JSON.stringify(p.tags),
        JSON.stringify(p.specs),
        p.rating,
        p.review_count,
        p.sales_count,
        p.featured,
      ]
    );
  }

  const reviews = [
    ['rev_01', 'prod_01', 'usr_cust_01', 'Priya Sharma', 5, 'Amazing ANC on flights!', 'Used these on a 7-hour flight—engine hum disappeared completely. Sound is crisp, comfortable earcups, and battery lasted all week.'],
    ['rev_02', 'prod_01', null, 'Rohan Verma', 5, 'Best studio wireless under 5k', 'Build feels super premium and multipoint switching between my MacBook and phone is seamless.'],
    ['rev_03', 'prod_01', null, 'Ananya Nair', 4, 'Great sound, slightly snug clamp', 'Audio clarity is superb and ANC is reliable, though clamping force feels a little snug during the first few days.'],
    ['rev_04', 'prod_02', 'usr_cust_01', 'Priya Sharma', 5, 'Dreamy typing feel', 'The gasket mount makes every keystroke smooth and quiet. Best upgrade to my home desk setup.'],
    ['rev_05', 'prod_02', null, 'Karthik Iyer', 5, 'Solid aluminum build', 'Heavy, durable, and zero wireless lag. Love the rotary volume knob.'],
    ['rev_06', 'prod_03', null, 'Vikram Patel', 5, 'Bright AMOLED & accurate GPS', 'Locks onto GPS in seconds during morning runs and the battery genuinely lasts two weeks.'],
    ['rev_07', 'prod_03', null, 'Meera Kapoor', 4, 'Great fitness companion', 'Sleep tracking is reliable and screen is bright outdoors. App notifications work cleanly.'],
    ['rev_08', 'prod_04', null, 'Siddharth Rao', 5, 'Awesome gym earbuds', 'Stays locked in while running and the call noise cancellation works great outdoors.'],
    ['rev_09', 'prod_04', null, 'Neha Gupta', 4, 'Good value for money', 'Crisp vocals and compact case. Wish wireless charging was slightly faster.'],
    ['rev_10', 'prod_05', null, 'Arjun Menon', 5, 'Zero glare at midnight', 'Transformed my late-night coding comfort. The wireless brightness puck feels so sleek.'],
    ['rev_11', 'prod_06', null, 'Devika Joshi', 5, 'Replaced 3 bulky chargers', 'Powers my MacBook Pro and iPhone at full speed simultaneously while staying cool.'],
    ['rev_12', 'prod_07', null, 'Kabir Malhotra', 5, 'Cleanest travel pack', 'Waterproof zippers survived monsoon rain and the laptop compartment is super protective.'],
    ['rev_13', 'prod_08', null, 'Tanya Bose', 4, 'Quiet sleep mode', 'Almost silent at night and visibly dropped dust levels in my apartment.'],
    ['rev_14', 'prod_09', null, 'Harsh Kulkarni', 5, 'Saved my wrist!', 'Took 2 days to adapt, now my wrist pain after 8-hour workdays is completely gone.'],
    ['rev_15', 'prod_10', null, 'Ishita Das', 5, 'Gorgeous ambient glow', 'Matter setup took 20 seconds and the warm circadian wake mode is amazing.'],
    ['rev_16', 'prod_11', null, 'Raghav Khanna', 5, 'Featherlight & accurate', 'Forgot I was wearing it on day one. Readiness and sleep insights are spot on.'],
    ['rev_17', 'prod_12', null, 'Nikhil Sood', 5, 'One cable desk magic', 'Drives dual 4K monitors plus 100W charging cleanly with zero flicker.'],
  ];

  for (const [id, productId, userId, author, rating, title, comment] of reviews) {
    await db.query(
      `INSERT INTO reviews (id, product_id, user_id, author_name, rating, title, comment, verified_purchase)
       VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)`,
      [id, productId, userId, author, rating, title, comment]
    );
  }

  const coupons = [
    ['AI10', 10, 500, 1500],
    ['NOVA15', 15, 3000, 3000],
    ['WELCOME20', 20, 4500, 4000],
  ];

  for (const [code, pct, minAmt, maxDisc] of coupons) {
    await db.query(
      `INSERT INTO coupons (code, discount_percent, min_order_amount, max_discount, active)
       VALUES ($1, $2, $3, $4, TRUE)`,
      [code, pct, minAmt, maxDisc]
    );
  }

  // Seed one completed sample order for Priya Sharma so Orders & Admin Analytics have rich data immediately
  await db.query(
    `INSERT INTO orders (
      id, order_number, user_id, status, payment_status, payment_method,
      subtotal, discount_amount, shipping_amount, tax_amount, total_amount,
      coupon_code, shipping_address, razorpay_order_id, razorpay_payment_id
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14,$15)`,
    [
      'ord_seed_01',
      'NM-2026-1001',
      'usr_cust_01',
      'delivered',
      'paid',
      'razorpay',
      10798,
      1619.7,
      0,
      1652.09,
      10830.39,
      'NOVA15',
      JSON.stringify({
        fullName: 'Priya Sharma',
        phone: '+91 98765 43210',
        line1: '402 Skyline Residency, Indiranagar',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560038',
        country: 'India',
      }),
      'order_seed_rzp_1001',
      'pay_seed_rzp_1001',
    ]
  );

  await db.query(
    `INSERT INTO order_items (id, order_id, product_id, title, image_url, unit_price, quantity, line_total)
     VALUES
       ($1, $2, 'prod_01', 'AeroPulse ANC Studio Headphones', 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80', 4999, 1, 4999),
       ($3, $2, 'prod_02', 'KeyForge Pro 75% Mechanical Keyboard', 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=800&q=80', 5799, 1, 5799)`,
    ['oi_seed_01', 'ord_seed_01', 'oi_seed_02']
  );

  console.log('[Seed] Database seeded with 12 products, 17 reviews, 3 coupons, and demo accounts.');
}
