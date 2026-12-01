export interface PresetColombianProduct {
  id: string;
  name: string;
  brand: string;
  category: string;
  price_cents: number;
  last_cost_cents: number;
  unit: string;
  barcode: string;
  image_url: string;
  en_oferta?: boolean;
  precio_oferta_cents?: number | null;
  default_stock?: number;
  min_stock?: number;
  allow_fractional?: boolean;
  description: string;
}

export const COLOMBIAN_PRODUCT_CATALOG: PresetColombianProduct[] = [
  {
    id: 'prod-leche-alqueria-1l',
    name: 'Leche Entera Alquería 1L',
    brand: 'Alquería',
    category: 'Lácteos y Huevos',
    price_cents: 450000,
    last_cost_cents: 340000,
    unit: 'litro',
    barcode: '7702177001234',
    image_url: '/images/products/leche-alqueria-1l.svg',
    en_oferta: true,
    precio_oferta_cents: 420000,
    description: 'Leche entera ultrapasteurizada UHT en bolsa de 1 litro.',
  },
  {
    id: 'prod-arroz-diana-1lb',
    name: 'Arroz Diana 500g (1 Libra)',
    brand: 'Diana',
    category: 'Granos y Abarrotes',
    price_cents: 280000,
    last_cost_cents: 210000,
    unit: 'libra',
    barcode: '7702001012345',
    image_url: '/images/products/arroz-diana-1lb.svg',
    en_oferta: false,
    description: 'Arroz blanco seleccionado de primera, rinde más y no se pega.',
  },
  {
    id: 'prod-huevos-aa-x30',
    name: 'Cubeta de Huevos AA x30',
    brand: 'Granja Paisa',
    category: 'Lácteos y Huevos',
    price_cents: 1850000,
    last_cost_cents: 1450000,
    unit: 'cubeta',
    barcode: '7709990003030',
    image_url: '/images/products/huevos-aa-x30.svg',
    en_oferta: true,
    precio_oferta_cents: 1750000,
    description: 'Cubeta de 30 huevos rojos campesinos tamaño AA frescos.',
  },
  {
    id: 'prod-chocolate-corona-500g',
    name: 'Chocolate Corona 500g',
    brand: 'Corona',
    category: 'Despensa y Café',
    price_cents: 890000,
    last_cost_cents: 690000,
    unit: 'libra',
    barcode: '7702004005009',
    image_url: '/images/products/chocolate-corona-500g.svg',
    en_oferta: false,
    description: 'Pastillas tradicionales para preparar chocolate caliente espumoso.',
  },
  {
    id: 'prod-arepas-antioquenas-x10',
    name: 'Arepas Antioqueñas de Maíz x10',
    brand: 'Don Maíz',
    category: 'Panadería y Arepa',
    price_cents: 420000,
    last_cost_cents: 290000,
    unit: 'paquete',
    barcode: '7708881112223',
    image_url: '/images/products/arepas-antioquenas-x10.svg',
    en_oferta: false,
    description: 'Paquete de 10 arepas de tela de puro maíz peto antioqueño.',
  },
  {
    id: 'prod-quesito-antioqueno-400g',
    name: 'Quesito Antioqueño Colanta 400g',
    brand: 'Colanta',
    category: 'Lácteos y Huevos',
    price_cents: 980000,
    last_cost_cents: 760000,
    unit: 'unidad',
    barcode: '7702123456789',
    image_url: '/images/products/quesito-antioqueno-400g.svg',
    en_oferta: false,
    description: 'Quesito fresco y suave tradicional paisa, ideal con arepa y chocolate.',
  },
  {
    id: 'prod-aceite-gourmet-1l',
    name: 'Aceite Gourmet Familia 1L',
    brand: 'Gourmet',
    category: 'Granos y Abarrotes',
    price_cents: 1250000,
    last_cost_cents: 980000,
    unit: 'litro',
    barcode: '7702020304050',
    image_url: '/images/products/aceite-gourmet-1l.svg',
    en_oferta: false,
    description: 'Aceite vegetal refinado cero colesterol para cocina diaria.',
  },
  {
    id: 'prod-cocacola-15l',
    name: 'Coca-Cola Original 1.5L',
    brand: 'Coca-Cola',
    category: 'Bebidas y Licores',
    price_cents: 650000,
    last_cost_cents: 480000,
    unit: 'litro',
    barcode: '7702535001505',
    image_url: '/images/products/cocacola-15l.svg',
    en_oferta: false,
    description: 'Gaseosa sabor original en botella de 1.5 litros para compartir.',
  },
  {
    id: 'prod-frijol-cargamanto-1lb',
    name: 'Fríjol Cargamanto Rojo 500g',
    brand: 'La Granja',
    category: 'Granos y Abarrotes',
    price_cents: 520000,
    last_cost_cents: 390000,
    unit: 'libra',
    barcode: '7703332221110',
    image_url: '/images/products/frijol-cargamanto-1lb.svg',
    en_oferta: false,
    description: 'Fríjol cargamanto rojo tradicional de cosecha colombiana para bandeja paisa.',
  },
  {
    id: 'prod-cafe-sello-rojo-500g',
    name: 'Café Sello Rojo 500g',
    brand: 'Sello Rojo',
    category: 'Despensa y Café',
    price_cents: 1480000,
    last_cost_cents: 1180000,
    unit: 'libra',
    barcode: '7702004001230',
    image_url: '/images/products/cafe-sello-rojo-500g.svg',
    en_oferta: true,
    precio_oferta_cents: 1390000,
    description: 'Café tostado y molido 100% colombiano, el café tradicional del hogar.',
  },
  {
    id: 'prod-panela-pastilla-unidad',
    name: 'Panela en Pastilla 500g',
    brand: 'Trapiche Real',
    category: 'Despensa y Café',
    price_cents: 320000,
    last_cost_cents: 220000,
    unit: 'unidad',
    barcode: '7705554443332',
    image_url: '/images/products/panela-pastilla-unidad.svg',
    en_oferta: false,
    description: 'Panela criolla natural 100% jugo de caña de trapiche antioqueño.',
  },
  {
    id: 'prod-jabon-rey-unidad',
    name: 'Jabón Rey Barra 300g',
    brand: 'Rey',
    category: 'Aseo y Hogar',
    price_cents: 290000,
    last_cost_cents: 190000,
    unit: 'unidad',
    barcode: '7702008001114',
    image_url: '/images/products/jabon-rey-unidad.svg',
    en_oferta: false,
    description: 'Barra azul de jabón multiusos tradicional para lavar ropa y hogar.',
  },
  {
    id: 'prod-gaseosa-colombiana-15l',
    name: 'Gaseosa Colombiana Postobón 1.5L',
    brand: 'Postobón',
    category: 'Bebidas y Licores',
    price_cents: 580000,
    last_cost_cents: 420000,
    unit: 'litro',
    barcode: '7702535002229',
    image_url: '/images/products/gaseosa-colombiana-15l.svg',
    en_oferta: false,
    description: 'La nuestra, gaseosa sabor a kola de 1.5 litros.',
  },
  {
    id: 'prod-chocoramo-unidad',
    name: 'Chocoramo Ramo 65g',
    brand: 'Ramo',
    category: 'Snacks y Dulces',
    price_cents: 260000,
    last_cost_cents: 180000,
    unit: 'unidad',
    barcode: '7702009003335',
    image_url: '/images/products/chocoramo-unidad.svg',
    en_oferta: false,
    description: 'Ponqué tradicional cubierto de chocolate, el favorito de los colombianos.',
  },
  {
    id: 'prod-papas-margarita-pollo',
    name: 'Papas Margarita Pollo 105g',
    brand: 'Margarita',
    category: 'Snacks y Dulces',
    price_cents: 390000,
    last_cost_cents: 270000,
    unit: 'unidad',
    barcode: '7702010004448',
    image_url: '/images/products/papas-margarita-pollo.svg',
    en_oferta: false,
    description: 'Papas fritas crujientes con el inconfundible sabor a pollo.',
  },
  {
    id: 'prod-aguacate-hass',
    name: 'Aguacate Hass Maduro',
    brand: 'Fruver Campesino',
    category: 'Frutas y Verduras',
    price_cents: 350000,
    last_cost_cents: 220000,
    unit: 'unidad',
    barcode: '7702010005555',
    image_url: '/images/products/aguacate-hass.svg',
    en_oferta: false,
    description: 'Aguacate Hass maduro en su punto, cremoso para ensaladas y arepas.',
  },
  {
    id: 'prod-leche-colanta-1l',
    name: 'Leche Colanta Entera 1L',
    brand: 'Colanta',
    category: 'Lácteos y Huevos',
    price_cents: 420000,
    last_cost_cents: 320000,
    unit: 'litro',
    barcode: '7702123000018',
    image_url: '/images/products/leche-colanta-1l.svg',
    en_oferta: true,
    precio_oferta_cents: 395000,
    description: 'Leche pasteurizada homogenizada 100% de hatos del campo antioqueño.',
  },
  {
    id: 'prod-huevos-santa-reyes-x30',
    name: 'Huevos Santa Reyes AA x30',
    brand: 'Santa Reyes',
    category: 'Lácteos y Huevos',
    price_cents: 1950000,
    last_cost_cents: 1520000,
    unit: 'cubeta',
    barcode: '7707221234567',
    image_url: '/images/products/huevos-santa-reyes.svg',
    en_oferta: false,
    description: 'Cubeta de 30 huevos rojos frescos de granja seleccionados tamaño AA.',
  },
  {
    id: 'prod-panela-dona-panela-500g',
    name: 'Panela Doña Panela 500g',
    brand: 'Doña Panela',
    category: 'Despensa y Café',
    price_cents: 350000,
    last_cost_cents: 240000,
    unit: 'unidad',
    barcode: '7703334445556',
    image_url: '/images/products/panela-dona-panela.svg',
    en_oferta: false,
    description: 'Pastilla de panela pura 100% jugo de caña natural de trapiche.',
  },
  {
    id: 'prod-arepas-chocolo-x5',
    name: 'Arepas de Chócolo Don Maíz x5',
    brand: 'Don Maíz',
    category: 'Panadería y Arepa',
    price_cents: 480000,
    last_cost_cents: 330000,
    unit: 'paquete',
    barcode: '7708882223334',
    image_url: '/images/products/arepas-chocolo.svg',
    en_oferta: true,
    precio_oferta_cents: 440000,
    description: 'Deliciosas arepas de maíz tierno dulce con quesito tradicional.',
  },
  {
    id: 'prod-salchichon-zenu-450g',
    name: 'Salchichón Tradicional Zenú 450g',
    brand: 'Zenú',
    category: 'Carnes y Salsas',
    price_cents: 890000,
    last_cost_cents: 680000,
    unit: 'unidad',
    barcode: '7702003004508',
    image_url: '/images/products/salchichon-zenu.svg',
    en_oferta: false,
    description: 'Salchichón tradicional colombiano de res y cerdo con el sello de calidad Zenú.',
  },
  {
    id: 'prod-saltin-noel-x3',
    name: 'Galletas Saltín Noel Tradicional x3',
    brand: 'Noel',
    category: 'Snacks y Dulces',
    price_cents: 460000,
    last_cost_cents: 330000,
    unit: 'paquete',
    barcode: '7702007001009',
    image_url: '/images/products/saltin-noel.svg',
    en_oferta: false,
    description: 'Paquete de 3 tacos de galletas de sal doradas y crocantes con sal marina.',
  },
  {
    id: 'prod-papa-capira-1kg',
    name: 'Papa Capira Lavada 1kg',
    brand: 'Fruver Campesino',
    category: 'Frutas y Verduras',
    price_cents: 320000,
    last_cost_cents: 210000,
    unit: 'kilo',
    barcode: '7702010006019',
    image_url: '/images/products/default-product.svg',
    en_oferta: false,
    default_stock: 25,
    min_stock: 5,
    allow_fractional: true,
    description: 'Papa capira fresca y lavada del oriente antioqueño, venta por kilo o granel.',
  },
  {
    id: 'prod-tomate-chonto-1lb',
    name: 'Tomate Chonto Maduro 1 Libra',
    brand: 'Fruver Campesino',
    category: 'Frutas y Verduras',
    price_cents: 240000,
    last_cost_cents: 155000,
    unit: 'libra',
    barcode: '7702010006026',
    image_url: '/images/products/default-product.svg',
    en_oferta: false,
    default_stock: 20,
    min_stock: 5,
    allow_fractional: true,
    description: 'Tomate chonto rojo maduro para hogao y ensaladas de la casa.',
  },
  {
    id: 'prod-platano-maduro-unidad',
    name: 'Plátano Maduro Unidad',
    brand: 'Fruver Campesino',
    category: 'Frutas y Verduras',
    price_cents: 180000,
    last_cost_cents: 110000,
    unit: 'unidad',
    barcode: '7702010006033',
    image_url: '/images/products/default-product.svg',
    en_oferta: false,
    default_stock: 24,
    min_stock: 6,
    allow_fractional: false,
    description: 'Plátano hartón maduro dulce, ideal para tajadas y sancocho.',
  },
  {
    id: 'prod-papel-familia-x4',
    name: 'Papel Higiénico Familia Triple Hoja x4',
    brand: 'Familia',
    category: 'Cuidado Personal',
    price_cents: 820000,
    last_cost_cents: 610000,
    unit: 'paquete',
    barcode: '7702026004012',
    image_url: '/images/products/default-product.svg',
    en_oferta: false,
    default_stock: 15,
    min_stock: 4,
    allow_fractional: false,
    description: 'Paca familiar de 4 rollos suaves de papel higiénico triple hoja.',
  },
  {
    id: 'prod-crema-colgate-75ml',
    name: 'Crema Dental Colgate Triple Acción 75ml',
    brand: 'Colgate',
    category: 'Cuidado Personal',
    price_cents: 690000,
    last_cost_cents: 510000,
    unit: 'unidad',
    barcode: '7702010007504',
    image_url: '/images/products/default-product.svg',
    en_oferta: false,
    default_stock: 12,
    min_stock: 3,
    allow_fractional: false,
    description: 'Crema dental con flúor para protección diaria de toda la familia.',
  },
  {
    id: 'prod-detergente-fab-1kg',
    name: 'Detergente en Polvo Fab Limón 1kg',
    brand: 'Fab',
    category: 'Aseo y Hogar',
    price_cents: 940000,
    last_cost_cents: 710000,
    unit: 'unidad',
    barcode: '7702006001005',
    image_url: '/images/products/default-product.svg',
    en_oferta: false,
    default_stock: 14,
    min_stock: 4,
    allow_fractional: false,
    description: 'Detergente en polvo con aroma cítrico de alto rendimiento.',
  },
];

export interface ColombianBasketBundle {
  id: 'completa' | 'desayuno' | 'despensa_aseo' | 'fruver_granel';
  name: string;
  emoji: string;
  description: string;
  categories: string[];
}

export const COLOMBIAN_BASKET_BUNDLES: ColombianBasketBundle[] = [
  {
    id: 'completa',
    name: 'Canasta Completa',
    emoji: '🇨🇴',
    description: 'Los 28 básicos de mayor rotación en tiendas de barrio en Medellín',
    categories: [],
  },
  {
    id: 'desayuno',
    name: 'Desayuno Paisa y Lácteos',
    emoji: '🥚',
    description: 'Leche, huevos, quesito, arepas, chocolate y café de la mañana',
    categories: ['Lácteos y Huevos', 'Panadería y Arepa', 'Despensa y Café'],
  },
  {
    id: 'despensa_aseo',
    name: 'Granos, Despensa y Aseo',
    emoji: '🍚',
    description: 'Arroz, fríjol, aceite, jabón Rey, detergente y cuidado personal',
    categories: ['Granos y Abarrotes', 'Aseo y Hogar', 'Cuidado Personal'],
  },
  {
    id: 'fruver_granel',
    name: 'Fruver y Granel',
    emoji: '🥑',
    description: 'Papa, tomate, plátano, aguacate y víveres listos para vender al peso',
    categories: ['Frutas y Verduras', 'Carnes y Salsas', 'Bebidas y Licores', 'Snacks y Dulces'],
  },
];

const BASKET_CATEGORY_EMOJIS: Record<string, string> = {
  'Lácteos y Huevos': '🥚',
  'Granos y Abarrotes': '🍚',
  'Despensa y Café': '☕',
  'Panadería y Arepa': '🥖',
  'Bebidas y Licores': '🥤',
  'Aseo y Hogar': '🧼',
  'Snacks y Dulces': '🍟',
  'Frutas y Verduras': '🥑',
  'Carnes y Salsas': '🥩',
  'Cuidado Personal': '🧻',
};

export interface ColombianBasketCategoryGroup {
  category: string;
  emoji: string;
  count: number;
  items: PresetColombianProduct[];
}

export function getColombianBasketCategories(): ColombianBasketCategoryGroup[] {
  const groups = new Map<string, PresetColombianProduct[]>();
  for (const item of COLOMBIAN_PRODUCT_CATALOG) {
    const existing = groups.get(item.category) || [];
    existing.push(item);
    groups.set(item.category, existing);
  }
  return Array.from(groups.entries()).map(([category, items]) => ({
    category,
    emoji: BASKET_CATEGORY_EMOJIS[category] || '📦',
    count: items.length,
    items,
  }));
}

export const DEFAULT_PRODUCT_IMAGE = '/images/products/default-product.svg';

/**
 * Busca inteligentemente una imagen del catálogo colombiano según el nombre o código de barras
 */
export function findColombianProductImage(name?: string, barcode?: string): string | null {
  if (barcode && barcode.trim()) {
    const byBarcode = COLOMBIAN_PRODUCT_CATALOG.find((p) => p.barcode === barcode.trim());
    if (byBarcode) return byBarcode.image_url;
  }

  if (!name || !name.trim()) return null;
  const normalizedName = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  // Coincidencias por marcas y productos específicos colombianos
  if (normalizedName.includes('salchichon') || normalizedName.includes('zenu')) {
    return '/images/products/salchichon-zenu.svg';
  }
  if (normalizedName.includes('saltin') || (normalizedName.includes('noel') && normalizedName.includes('galleta'))) {
    return '/images/products/saltin-noel.svg';
  }
  if (normalizedName.includes('chocolo') || (normalizedName.includes('arepa') && (normalizedName.includes('choclo') || normalizedName.includes('dulce')))) {
    return '/images/products/arepas-chocolo.svg';
  }
  if (normalizedName.includes('santa reyes')) {
    return '/images/products/huevos-santa-reyes.svg';
  }
  if (normalizedName.includes('dona panela') || normalizedName.includes('doña panela')) {
    return '/images/products/panela-dona-panela.svg';
  }
  if (normalizedName.includes('leche') && normalizedName.includes('colanta')) {
    return '/images/products/leche-colanta-1l.svg';
  }
  if (normalizedName.includes('aguacate') || normalizedName.includes('hass') || normalizedName.includes('palta')) {
    return '/images/products/aguacate-hass.svg';
  }
  if (normalizedName.includes('alqueria') || (normalizedName.includes('leche') && normalizedName.includes('entera'))) {
    return '/images/products/leche-alqueria-1l.svg';
  }
  if (normalizedName.includes('diana') || (normalizedName.includes('arroz') && (normalizedName.includes('blanco') || normalizedName.includes('libra')))) {
    return '/images/products/arroz-diana-1lb.svg';
  }
  if (normalizedName.includes('huevo') || normalizedName.includes('cubeta')) {
    return '/images/products/huevos-aa-x30.svg';
  }
  if (normalizedName.includes('corona') || normalizedName.includes('chocolate')) {
    return '/images/products/chocolate-corona-500g.svg';
  }
  if (normalizedName.includes('arepa')) {
    return '/images/products/arepas-antioquenas-x10.svg';
  }
  if (normalizedName.includes('quesito') || (normalizedName.includes('queso') && normalizedName.includes('colanta'))) {
    return '/images/products/quesito-antioqueno-400g.svg';
  }
  if (normalizedName.includes('aceite') || normalizedName.includes('gourmet')) {
    return '/images/products/aceite-gourmet-1l.svg';
  }
  if (normalizedName.includes('coca') || normalizedName.includes('cola')) {
    return '/images/products/cocacola-15l.svg';
  }
  if (normalizedName.includes('frijol') || normalizedName.includes('cargamanto')) {
    return '/images/products/frijol-cargamanto-1lb.svg';
  }
  if (normalizedName.includes('cafe') || normalizedName.includes('sello rojo')) {
    return '/images/products/cafe-sello-rojo-500g.svg';
  }
  if (normalizedName.includes('panela')) {
    return '/images/products/panela-pastilla-unidad.svg';
  }
  if (normalizedName.includes('jabon rey') || (normalizedName.includes('jabon') && normalizedName.includes('rey'))) {
    return '/images/products/jabon-rey-unidad.svg';
  }
  if (normalizedName.includes('colombiana') || (normalizedName.includes('postobon') && normalizedName.includes('kola'))) {
    return '/images/products/gaseosa-colombiana-15l.svg';
  }
  if (normalizedName.includes('chocoramo') || normalizedName.includes('ramo')) {
    return '/images/products/chocoramo-unidad.svg';
  }
  if (normalizedName.includes('margarita') || (normalizedName.includes('papa') && normalizedName.includes('pollo'))) {
    return '/images/products/papas-margarita-pollo.svg';
  }

  return null;
}
