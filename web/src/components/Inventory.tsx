import { useEffect, useMemo, useState } from 'react';
import { Product } from '../firebase/db';
import { useProducts } from '../hooks/useProducts';
import { useIsMobile } from '../hooks/useMediaQuery';
import { useBarcode } from '../hooks/useBarcode';
import { useHasRole } from '../auth/CurrentUserContext';
import { addProduct, deleteProduct, updateProduct, type NewProductInput } from '../services/productService';
import {
  checkExpiringProducts,
  getDaysUntilExpiration,
  getStockAlertCount,
} from '../services/stockAlertService';
import { getCombos, createCombo, updateCombo, deleteCombo, subscribeToCombos } from '../services/comboService';
import { Combo, ComboItem, NewComboInput } from '../types/combo';
import AddProductModal from './AddProductModal';
import BarcodeScanner from './BarcodeScanner';
import { ShrinkageModal } from './ShrinkageModal';
import { ProductKardexModal } from './ProductKardexModal';
import { CatalogBulkImportModal } from './CatalogBulkImportModal';
import { ColombianBasketWizardModal } from './ColombianBasketWizardModal';
import { Icon } from './ui/Icon';
import { Modal } from './ui/Modal';
import { PageHeader } from './ui/PageHeader';
import { useConfirm } from './ui/ConfirmDialog';
import { formatCOP, formatCentsCOP } from '../utils/currency';
import { formatQuantityNumber, roundQuantity } from '../utils/bulkWeight';
import { ProductImage } from './ui/ProductImage';
import { ProductPhotoUploader } from './ui/ProductPhotoUploader';
import { WholesaleTiersEditor } from './ui/WholesaleTiersEditor';
import {
  getPrimaryWholesaleTier,
  parseWholesaleTiers,
  validateWholesaleTiersInput,
  type WholesaleTier,
} from '../utils/wholesalePricing';

const formatPrice = (cents: number) => `$${(cents / 100).toFixed(0)}`;

function getExpirationBadge(expirationDate?: string | null): {
  label: string;
  chipClass: string;
  urgent: boolean;
} | null {
  const days = getDaysUntilExpiration(expirationDate);
  if (days === null) return null;
  if (days < 0) {
    return {
      label: `Vencido (${Math.abs(days)}d)`,
      chipClass: 'bg-red-100 text-red-800 border border-red-300',
      urgent: true,
    };
  }
  if (days === 0) {
    return {
      label: 'Vence hoy',
      chipClass: 'bg-red-100 text-red-800 border border-red-300',
      urgent: true,
    };
  }
  if (days <= 3) {
    return {
      label: `Vence en ${days}d`,
      chipClass: 'bg-orange-100 text-orange-800 border border-orange-300',
      urgent: true,
    };
  }
  if (days <= 7) {
    return {
      label: `Vence en ${days}d`,
      chipClass: 'bg-amber-100 text-amber-800 border border-amber-300',
      urgent: true,
    };
  }
  return {
    label: `Vence ${expirationDate?.slice(0, 10)}`,
    chipClass: 'bg-slate-100 text-slate-600',
    urgent: false,
  };
}

interface EditDraft {
  name: string;
  price: string;
  stock: string;
  category: string;
  barcode: string;
  unit: string;
  min_stock: string;
  image_url: string;
  expiration_date: string;
  visible_kiosco: boolean;
  visible_tienda: boolean;
  en_oferta: boolean;
  precio_oferta: string;
  allow_fractional: boolean;
  adjustment_reason: string;
  wholesale_tiers: WholesaleTier[];
}

const EMPTY_DRAFT: EditDraft = {
  name: '',
  price: '',
  stock: '',
  category: '',
  barcode: '',
  unit: 'unidad',
  min_stock: '5',
  image_url: '',
  expiration_date: '',
  visible_kiosco: true,
  visible_tienda: true,
  en_oferta: false,
  precio_oferta: '',
  allow_fractional: false,
  adjustment_reason: '',
  wholesale_tiers: [],
};

export interface PasilloDef {
  id: string;
  name: string;
  shortName: string;
  emoji: string;
  color: string;
  description: string;
  categories: string[];
}

export const PASILLOS_ABASTOS: PasilloDef[] = [
  {
    id: 'fruver',
    name: 'Frutas y Verduras',
    shortName: 'Fruver',
    emoji: '🥑',
    color: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    description: 'Tomates, plátanos, aguacate, papa y legumbres',
    categories: ['Fruver', 'Frutas y Verduras', 'Verduras', 'Frutas', 'Legumbres'],
  },
  {
    id: 'panaderia',
    name: 'Panadería y Arepas',
    shortName: 'Panadería',
    emoji: '🥖',
    color: 'bg-amber-50 text-amber-800 border-amber-200',
    description: 'Arepas de chócolo, pan campesino, calados y tostadas',
    categories: ['Panadería', 'Panadería y Arepas', 'Arepas', 'Pan'],
  },
  {
    id: 'lacteos',
    name: 'Lácteos y Huevos',
    shortName: 'Lácteos',
    emoji: '🥚',
    color: 'bg-blue-50 text-blue-800 border-blue-200',
    description: 'Leche entera, quesito antioqueño, mantequilla y huevos',
    categories: ['Lácteos', 'Lácteos y Huevos', 'Huevos', 'Quesos'],
  },
  {
    id: 'despensa',
    name: 'Granos y Despensa',
    shortName: 'Granos',
    emoji: '🍚',
    color: 'bg-orange-50 text-orange-800 border-orange-200',
    description: 'Arroz Diana, frijol bola roja, panela, lentejas y aceite',
    categories: ['Granos', 'Granos y Despensa', 'Abarrotes', 'Despensa'],
  },
  {
    id: 'carnes',
    name: 'Carnes y Salsamentaria',
    shortName: 'Carnes',
    emoji: '🥩',
    color: 'bg-rose-50 text-rose-800 border-rose-200',
    description: 'Pollo campesino, tocineta, salchichas y embutidos',
    categories: ['Carnes', 'Carnes y Salsamentaria', 'Pollo', 'Salsamentaria', 'Embutidos'],
  },
  {
    id: 'snacks',
    name: 'Snacks y Confitería',
    shortName: 'Snacks',
    emoji: '🍟',
    color: 'bg-purple-50 text-purple-800 border-purple-200',
    description: 'Papas fritas, galletas festival, chocolatinas y dulces',
    categories: ['Snacks', 'Snacks y Confitería', 'Confitería', 'Dulces', 'Galletas'],
  },
  {
    id: 'bebidas',
    name: 'Bebidas y Licores',
    shortName: 'Bebidas',
    emoji: '🥤',
    color: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    description: 'Gaseosas Postobón, jugos Hit, agua, café y cerveza',
    categories: ['Bebidas', 'Bebidas y Licores', 'Gaseosas', 'Café', 'Licores'],
  },
  {
    id: 'aseo',
    name: 'Aseo y Hogar',
    shortName: 'Aseo',
    emoji: '🧼',
    color: 'bg-teal-50 text-teal-800 border-teal-200',
    description: 'Detergente, límpido, jabón Rey y esponjillas',
    categories: ['Aseo', 'Aseo y Hogar', 'Limpieza', 'Detergentes'],
  },
  {
    id: 'cuidado',
    name: 'Cuidado Personal',
    shortName: 'Cuidado',
    emoji: '🧻',
    color: 'bg-pink-50 text-pink-800 border-pink-200',
    description: 'Papel higiénico, crema dental, champú y jabón de baño',
    categories: ['Cuidado Personal', 'Higiene', 'Farmacia'],
  },
];

function matchPasillo(product: Product, pasilloId: string): boolean {
  if (pasilloId === 'all') return true;
  const def = PASILLOS_ABASTOS.find((p) => p.id === pasilloId);
  if (!def) return false;
  const cat = (product.category || '').toLowerCase();
  return def.categories.some((c) => cat.includes(c.toLowerCase()));
}

function parseNonNegativeInt(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

function parseNonNegativeStock(value: string, allowFractional: boolean): number | null {
  const clean = value.replace(',', '.').trim();
  if (!clean) return null;
  const num = Number(clean);
  if (!Number.isFinite(num) || num < 0) return null;
  if (!allowFractional) {
    if (Math.abs(num - Math.round(num)) >= 1e-6) return null;
    return Math.round(num);
  }
  return roundQuantity(num, true);
}

function stockTone(stock: number): { text: string; chip: string; label: string | null } {
  if (stock === 0) return { text: 'text-red-600', chip: 'bg-red-100 text-red-700', label: 'Sin stock' };
  if (stock <= 5) return { text: 'text-orange-600', chip: 'bg-orange-100 text-orange-700', label: 'Crítico' };
  if (stock <= 10) return { text: 'text-yellow-600', chip: 'bg-yellow-100 text-yellow-700', label: 'Bajo' };
  return { text: 'text-sf-text', chip: '', label: null };
}

const Inventory = () => {
  const { products, loading, error: loadError } = useProducts();
  const isMobile = useIsMobile();
  const canEdit = useHasRole(['admin', 'manager']);
  const canDelete = useHasRole(['admin']);
  const { confirm, confirmDialog } = useConfirm();

  // Pestañas principales
  const [activeTab, setActiveTab] = useState<'table' | 'catalog' | 'combos'>('table');

  // Filtros de catálogo y pasillos
  const [selectedPasillo, setSelectedPasillo] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [quickFilter, setQuickFilter] = useState<'all' | 'offers' | 'low_stock' | 'expiring'>('all');

  // Modales y edición
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBulkImportModal, setShowBulkImportModal] = useState(false);
  const [showBasketWizard, setShowBasketWizard] = useState(false);
  const [showShrinkageModal, setShowShrinkageModal] = useState(false);
  const [shrinkageProductId, setShrinkageProductId] = useState<string | undefined>(undefined);
  const [kardexProduct, setKardexProduct] = useState<Product | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editDraft, setEditDraft] = useState<EditDraft>(EMPTY_DRAFT);
  const [editError, setEditError] = useState('');
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState('');

  // Edición rápida en línea (Blinkit)
  const [inlineEditingId, setInlineEditingId] = useState<string | null>(null);
  const [inlineStock, setInlineStock] = useState<number>(0);
  const [inlinePriceCents, setInlinePriceCents] = useState<number>(0);

  // Combos
  const [combos, setCombos] = useState<Combo[]>([]);
  const [showComboModal, setShowComboModal] = useState(false);
  const [editingCombo, setEditingCombo] = useState<Combo | null>(null);
  const [comboName, setComboName] = useState('');
  const [comboDescription, setComboDescription] = useState('');
  const [comboPricePesos, setComboPricePesos] = useState('');
  const [comboImageUrl, setComboImageUrl] = useState('');
  const [comboItems, setComboItems] = useState<ComboItem[]>([]);
  const [comboSaving, setComboSaving] = useState(false);
  const [comboError, setComboError] = useState('');

  useEffect(() => {
    return subscribeToCombos(
      (data) => setCombos(data),
      (err) => console.error('Error suscribiendo a combos:', err)
    );
  }, []);

  const openShrinkage = (productId?: string) => {
    setShrinkageProductId(productId);
    setShowShrinkageModal(true);
  };

  const openEdit = (product: Product) => {
    setEditDraft({
      name: product.name,
      price: String(product.price_cents),
      stock: formatQuantityNumber(product.stock),
      category: product.category || '',
      barcode: product.barcode ?? '',
      unit: product.unit || 'unidad',
      min_stock: String(product.min_stock ?? 5),
      image_url: product.image_url ?? '',
      expiration_date: product.expiration_date ? product.expiration_date.slice(0, 10) : '',
      visible_kiosco: product.visible_kiosco !== undefined ? Boolean(product.visible_kiosco) : true,
      visible_tienda: product.visible_tienda !== undefined ? Boolean(product.visible_tienda) : true,
      en_oferta: product.en_oferta !== undefined ? Boolean(product.en_oferta) : false,
      precio_oferta: product.precio_oferta_cents ? String(product.precio_oferta_cents) : '',
      allow_fractional: Boolean(product.allow_fractional),
      adjustment_reason: '',
      wholesale_tiers: parseWholesaleTiers(product.wholesale_tiers ?? product.wholesale_tiers_json),
    });
    setEditError('');
    setEditingProduct(product);
  };

  const closeEdit = () => {
    setEditingProduct(null);
    setEditError('');
  };

  const filteredProducts = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return products.filter((product) => {
      // Filtro de pasillo
      if (!matchPasillo(product, selectedPasillo)) return false;

      // Filtro rápido
      if (quickFilter === 'offers' && !product.en_oferta) return false;
      if (quickFilter === 'low_stock' && product.stock > (product.min_stock ?? 5)) return false;
      if (quickFilter === 'expiring') {
        const daysLeft = getDaysUntilExpiration(product.expiration_date);
        if (daysLeft === null || daysLeft > 7 || product.stock <= 0) return false;
      }

      // Búsqueda por texto
      if (!term) return true;
      return (
        product.name.toLowerCase().includes(term) ||
        (product.category || '').toLowerCase().includes(term) ||
        (product.barcode || '').includes(term)
      );
    });
  }, [products, selectedPasillo, quickFilter, searchTerm]);

  const alertCount = useMemo(() => getStockAlertCount(products), [products]);
  const expiringAlerts = useMemo(() => checkExpiringProducts(products, 7), [products]);
  const expiringValueAtRiskCents = useMemo(
    () => expiringAlerts.reduce((acc, alert) => acc + alert.estimatedValueAtRiskCents, 0),
    [expiringAlerts]
  );

  // Conteo de productos por pasillo para Rappi Aisles
  const pasilloCounts = useMemo(() => {
    const counts: Record<string, number> = { all: products.length };
    PASILLOS_ABASTOS.forEach((p) => {
      counts[p.id] = products.filter((prod) => matchPasillo(prod, p.id)).length;
    });
    return counts;
  }, [products]);

  const handleBarcodeScan = async (code: string) => {
    const found = products.find((product) => product.barcode === code);
    if (found) {
      if (canEdit) openEdit(found);
      else setSearchTerm(code);
      return;
    }
    if (!canEdit) {
      setActionError(`Código ${code} no encontrado.`);
      return;
    }
    const create = await confirm({
      title: 'Código no encontrado',
      message: `El código ${code} no está registrado. ¿Quieres crear el producto?`,
      confirmLabel: 'Crear producto',
    });
    if (create) setShowAddModal(true);
  };

  const { isOpen: isScannerOpen, open: openScanner, close: closeScanner, handleScan } = useBarcode(handleBarcodeScan);

  const handleAddProduct = async (input: NewProductInput) => {
    setActionError('');
    try {
      await addProduct(input);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error al agregar producto');
    }
  };

  const handleSaveEdit = async () => {
    if (!editingProduct) return;
    const name = editDraft.name.trim();
    const price = parseNonNegativeInt(editDraft.price);
    const stock = parseNonNegativeStock(editDraft.stock, editDraft.allow_fractional);
    const minStock = parseNonNegativeInt(editDraft.min_stock) ?? 5;
    const precioOferta = editDraft.precio_oferta.trim() ? parseNonNegativeInt(editDraft.precio_oferta) : null;

    if (!name) {
      setEditError('El nombre es requerido');
      return;
    }
    if (price === null) {
      setEditError('El precio debe ser un entero en centavos mayor o igual a 0');
      return;
    }
    if (stock === null) {
      setEditError(
        editDraft.allow_fractional
          ? 'El stock debe ser un número válido mayor o igual a 0'
          : 'El stock debe ser un entero mayor o igual a 0 (o activa Venta a Granel)'
      );
      return;
    }
    const tiersValidation = validateWholesaleTiersInput(editDraft.wholesale_tiers, price);
    if (!tiersValidation.valid) {
      setEditError(tiersValidation.error);
      return;
    }
    setEditError('');
    setActionError('');
    setSaving(true);
    try {
      const updatedPayload = {
        ...editingProduct,
        name,
        price_cents: price,
        stock,
        category: editDraft.category.trim(),
        barcode: editDraft.barcode.trim() || undefined,
        unit: editDraft.unit || 'unidad',
        min_stock: minStock,
        image_url: editDraft.image_url.trim() || undefined,
        expiration_date: editDraft.expiration_date.trim() || null,
        visible_kiosco: editDraft.visible_kiosco,
        visible_tienda: editDraft.visible_tienda,
        en_oferta: editDraft.en_oferta,
        precio_oferta_cents: precioOferta ?? undefined,
        allow_fractional: editDraft.allow_fractional,
        wholesale_tiers: tiersValidation.tiers,
        wholesale_tiers_json: tiersValidation.json,
      };
      const cleanReason = editDraft.adjustment_reason.trim();
      if (cleanReason) {
        await updateProduct(updatedPayload, cleanReason);
      } else {
        await updateProduct(updatedPayload);
      }
      closeEdit();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Error al editar producto');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product: Product) => {
    const accepted = await confirm({
      title: 'Eliminar producto',
      message: `¿Seguro que quieres eliminar "${product.name}"? Esta acción no se puede deshacer.`,
      confirmLabel: 'Eliminar',
      danger: true,
    });
    if (!accepted) return;
    setActionError('');
    try {
      await deleteProduct(product.id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error al eliminar producto');
    }
  };

  // Edición rápida en línea (Blinkit)
  const startInlineEdit = (product: Product) => {
    setInlineEditingId(product.id);
    setInlineStock(product.stock);
    setInlinePriceCents(product.price_cents);
  };

  const saveInlineEdit = async (product: Product) => {
    try {
      await updateProduct({
        ...product,
        stock: inlineStock,
        price_cents: inlinePriceCents,
      });
      setInlineEditingId(null);
    } catch (err) {
      setActionError('Error al guardar edición rápida');
    }
  };

  const toggleProductFlag = async (product: Product, flag: 'visible_kiosco' | 'visible_tienda' | 'en_oferta') => {
    try {
      const currentVal = Boolean(product[flag]);
      await updateProduct({
        ...product,
        [flag]: !currentVal,
      });
    } catch (err) {
      setActionError('Error al actualizar visibilidad');
    }
  };

  // Combos
  const openNewCombo = () => {
    setEditingCombo(null);
    setComboName('');
    setComboDescription('');
    setComboPricePesos('');
    setComboImageUrl('/images/products/combo-desayuno-paisa.svg');
    setComboItems([]);
    setComboError('');
    setShowComboModal(true);
  };

  const openEditCombo = (c: Combo) => {
    setEditingCombo(c);
    setComboName(c.name);
    setComboDescription(c.description);
    setComboPricePesos(String(Math.round(c.price_cents / 100)));
    setComboImageUrl(c.image_url || '');
    setComboItems([...c.items]);
    setComboError('');
    setShowComboModal(true);
  };

  const handleAddComboItem = (product: Product) => {
    const existing = comboItems.find((it) => it.product_id === product.id);
    if (existing) {
      setComboItems(
        comboItems.map((it) => (it.product_id === product.id ? { ...it, quantity: it.quantity + 1 } : it))
      );
    } else {
      setComboItems([
        ...comboItems,
        {
          product_id: product.id,
          product_name: product.name,
          quantity: 1,
          unit_price_cents: product.price_cents,
        },
      ]);
    }
  };

  const handleRemoveComboItem = (productId: string) => {
    setComboItems(comboItems.filter((it) => it.product_id !== productId));
  };

  const handleUpdateComboQuantity = (productId: string, delta: number) => {
    setComboItems((prev) =>
      prev
        .map((it) => {
          if (it.product_id === productId) {
            const next = it.quantity + delta;
            return next > 0 ? { ...it, quantity: next } : null;
          }
          return it;
        })
        .filter(Boolean) as ComboItem[]
    );
  };

  const handleSaveCombo = async () => {
    if (!comboName.trim()) {
      setComboError('El nombre del combo es obligatorio');
      return;
    }
    if (comboItems.length === 0) {
      setComboError('Agrega al menos un producto al combo');
      return;
    }
    const pesos = parseInt(comboPricePesos.replace(/[^0-9]/g, ''), 10);
    if (isNaN(pesos) || pesos <= 0) {
      setComboError('Ingresa un precio válido en pesos para el combo');
      return;
    }

    setComboSaving(true);
    setComboError('');

    try {
      if (editingCombo) {
        await updateCombo({
          ...editingCombo,
          name: comboName.trim(),
          description: comboDescription.trim(),
          price_cents: pesos * 100,
          items: comboItems,
          image_url: comboImageUrl.trim() || undefined,
        });
      } else {
        await createCombo({
          name: comboName.trim(),
          description: comboDescription.trim(),
          price_cents: pesos * 100,
          items: comboItems,
          image_url: comboImageUrl.trim() || undefined,
        });
      }
      setShowComboModal(false);
    } catch (err) {
      setComboError(err instanceof Error ? err.message : 'Error al guardar combo');
    } finally {
      setComboSaving(false);
    }
  };

  const handleDeleteCombo = async (comboId: string, name: string) => {
    const accepted = await confirm({
      title: 'Eliminar Combo',
      message: `¿Deseas eliminar "${name}" del catálogo?`,
      confirmLabel: 'Eliminar',
      danger: true,
    });
    if (!accepted) return;
    try {
      await deleteCombo(comboId);
    } catch (err) {
      setActionError('Error al eliminar combo');
    }
  };

  const badge = alertCount > 0 ? (
    <span className="chip bg-red-500 text-white">{alertCount} alertas</span>
  ) : null;

  if (loading && products.length === 0) {
    return (
      <section className="space-y-4">
        <PageHeader title="Inventario" />
        <div className="py-8 text-center text-gray-500">Cargando productos...</div>
      </section>
    );
  }

  if (loadError && products.length === 0) {
    return (
      <section className="space-y-4">
        <PageHeader title="Inventario" />
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-700">
          {loadError}
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <PageHeader
        title="Inventario y Catálogo"
        badge={badge}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canEdit && (
              <button
                type="button"
                onClick={() => setShowBasketWizard(true)}
                className="btn-secondary min-h-[44px] border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
              >
                🇨🇴 Canasta Rápida
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => setShowBulkImportModal(true)}
                className="btn-secondary min-h-[44px] border-blue-300 bg-blue-50 text-blue-900 hover:bg-blue-100"
              >
                📥 Importar CSV / Precios
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => openShrinkage()}
                className="btn-secondary border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
              >
                📉 Mermas y Averías
              </button>
            )}
            <button type="button" onClick={openScanner} className="btn-secondary">
              <Icon name="scan" size={18} />
              Escanear
            </button>
            {canEdit && !isMobile && (
              <button type="button" onClick={() => setShowAddModal(true)} className="btn-primary">
                <Icon name="plus" size={18} />
                Agregar producto
              </button>
            )}
          </div>
        }
      />

      {canEdit && !loading && products.length <= 3 && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-blue-200 bg-gradient-to-r from-blue-50 to-emerald-50 px-4 py-3 text-sm sm:flex-row sm:items-center">
          <div>
            <p className="font-bold text-slate-900">
              🚀 Arma o actualiza tu catálogo en menos de 1 minuto
            </p>
            <p className="text-xs text-slate-600">
              Carga la Canasta Familiar Colombiana con precios sugeridos o sube tu Excel/CSV para crear productos y actualizar precios en lote.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowBasketWizard(true)}
              className="btn-primary min-h-[44px] px-3 text-xs font-bold"
            >
              🇨🇴 Cargar Canasta Colombiana
            </button>
            <button
              type="button"
              onClick={() => setShowBulkImportModal(true)}
              className="btn-secondary min-h-[44px] bg-white px-3 text-xs font-semibold"
            >
              📥 Importar Excel / CSV
            </button>
          </div>
        </div>
      )}

      {expiringAlerts.length > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-sm sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <span className="text-lg leading-none">⏰</span>
            <div>
              <p className="font-semibold text-amber-950">
                {expiringAlerts.length}{' '}
                {expiringAlerts.length === 1
                  ? 'producto próximo a vencer o vencido'
                  : 'productos próximos a vencer o vencidos'}{' '}
                (Fruver, Lácteos y Bodega)
              </p>
              <p className="text-xs text-amber-800 tabular-nums">
                Capital en riesgo al costo: <strong>{formatCentsCOP(expiringValueAtRiskCents)}</strong>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setQuickFilter(quickFilter === 'expiring' ? 'all' : 'expiring')}
              aria-pressed={quickFilter === 'expiring'}
              className={`min-h-[44px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                quickFilter === 'expiring'
                  ? 'border-amber-700 bg-amber-700 text-white'
                  : 'border-amber-300 bg-white text-amber-900 hover:bg-amber-100'
              }`}
            >
              {quickFilter === 'expiring' ? 'Mostrar todos' : `⏰ Filtrar por vencer (${expiringAlerts.length})`}
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={() => openShrinkage(expiringAlerts[0]?.productId)}
                className="min-h-[44px] rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-red-700"
              >
                📉 Dar de baja merma
              </button>
            )}
          </div>
        </div>
      )}

      {/* Selector de Pestañas Principales (Tabla, Catálogo Táctil, Combos) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-2">
        <div className="flex rounded-xl bg-slate-100 p-1 shadow-inner">
          <button
            type="button"
            onClick={() => setActiveTab('table')}
            aria-pressed={activeTab === 'table'}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'table' ? 'bg-white text-sf-primary shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Icon name="list" size={16} />
            <span>Vista Tabla</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            aria-pressed={activeTab === 'catalog'}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'catalog' ? 'bg-white text-sf-primary shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Icon name="grid" size={16} />
            <span>Catálogo Táctil (Blinkit + Pasillos)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('combos')}
            aria-pressed={activeTab === 'combos'}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'combos' ? 'bg-white text-sf-primary shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Icon name="package" size={16} />
            <span>Combos y Kits ({combos.length})</span>
          </button>
        </div>

        {activeTab === 'combos' && canEdit && (
          <button
            type="button"
            onClick={openNewCombo}
            className="flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            <Icon name="plus" size={16} />
            <span>+ Nuevo Combo</span>
          </button>
        )}
      </div>

      {(actionError || loadError) && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError || loadError}
        </div>
      )}

      {/* ============================================================== */}
      {/* PESTAÑA 1: VISTA TABLA CLÁSICA (Mantiene total compatibilidad) */}
      {/* ============================================================== */}
      {activeTab === 'table' && (
        <>
          <div className="relative">
            <Icon
              name="search"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              size={20}
            />
            <label htmlFor="inventory-search" className="sr-only">
              Buscar por nombre, categoría o código
            </label>
            <input
              id="inventory-search"
              type="search"
              inputMode="search"
              placeholder="Buscar por nombre, categoría o código"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              className="input pl-10"
            />
          </div>

          {filteredProducts.length === 0 ? (
            <div className="card py-8 text-center text-gray-500">
              {products.length === 0 ? 'No hay productos en el inventario' : 'No hay resultados para tu búsqueda'}
            </div>
          ) : isMobile ? (
            <ul className="space-y-2" aria-label="Productos">
              {filteredProducts.map((product) => {
                const tone = stockTone(product.stock);
                const expBadge = getExpirationBadge(product.expiration_date);
                const primaryWholesale = getPrimaryWholesaleTier(product);
                return (
                  <li key={product.id} className="card p-3">
                    <div className="flex items-start gap-3">
                      {product.image_url ? (
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-50 p-1 border border-slate-200 overflow-hidden">
                          <img
                            src={product.image_url}
                            alt=""
                            className="h-full w-full object-contain"
                            loading="lazy"
                          />
                        </div>
                      ) : (
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xl border border-slate-200">
                          📦
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-sf-text">{product.name}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
                          <span className="chip bg-sf-cyan/10 text-sf-cyan">{product.category || 'Sin categoría'}</span>
                          <span className="chip bg-slate-100 text-slate-700">{product.unit || 'unidad'}</span>
                          {Boolean(product.allow_fractional) && (
                            <span className="chip bg-emerald-100 text-emerald-800 border border-emerald-200">
                              ⚖️ Granel
                            </span>
                          )}
                          {primaryWholesale && (
                            <span className="chip bg-amber-100 text-amber-800 border border-amber-200">
                              🏷️ {primaryWholesale.min_quantity}+ a {formatCentsCOP(primaryWholesale.unit_price_cents)}
                            </span>
                          )}
                          {expBadge && <span className={`chip ${expBadge.chipClass}`}>{expBadge.label}</span>}
                          {product.barcode && <span className="font-mono">{product.barcode}</span>}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-sf-primary">{formatPrice(product.price_cents)}</p>
                        <p className={`text-sm font-medium ${tone.text}`}>
                          {formatQuantityNumber(product.stock)} <span className="text-xs font-normal text-gray-500">uds.</span>
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span>{tone.label && <span className={`chip ${tone.chip}`}>{tone.label}</span>}</span>
                      <div className="flex flex-wrap justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setKardexProduct(product)}
                          aria-label={`Ver Kardex de ${product.name}`}
                          className="min-h-[44px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          📋 Kardex
                        </button>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => openShrinkage(product.id)}
                              aria-label={`Registrar merma de ${product.name}`}
                              title="Registrar merma / avería"
                              className="icon-btn text-amber-700 hover:bg-amber-50"
                            >
                              <span aria-hidden="true">📉</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(product)}
                              aria-label={`Editar ${product.name}`}
                              className="icon-btn text-sf-primary hover:bg-sf-light"
                            >
                              <Icon name="pencil" size={20} />
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => handleDelete(product)}
                                aria-label={`Eliminar ${product.name}`}
                                className="icon-btn text-red-600 hover:bg-red-50"
                              >
                                <Icon name="trash" size={20} />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="card overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-sf-primary text-white">
                  <tr>
                    <th scope="col" className="px-2.5 py-3 text-left text-xs font-semibold uppercase tracking-wide xl:px-4">
                      Nombre
                    </th>
                    <th scope="col" className="px-2.5 py-3 text-left text-xs font-semibold uppercase tracking-wide xl:px-4">
                      Categoría
                    </th>
                    <th scope="col" className="px-2.5 py-3 text-left text-xs font-semibold uppercase tracking-wide xl:px-4">
                      Presentación
                    </th>
                    <th scope="col" className="hidden px-2.5 py-3 text-left text-xs font-semibold uppercase tracking-wide xl:table-cell xl:px-4">
                      Código
                    </th>
                    <th scope="col" className="px-2.5 py-3 text-right text-xs font-semibold uppercase tracking-wide xl:px-4">
                      Precio
                    </th>
                    <th scope="col" className="px-2.5 py-3 text-right text-xs font-semibold uppercase tracking-wide xl:px-4">
                      Stock
                    </th>
                    <th scope="col" className="px-2.5 py-3 text-center text-xs font-semibold uppercase tracking-wide xl:px-4">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {filteredProducts.map((product) => {
                    const tone = stockTone(product.stock);
                    const expBadge = getExpirationBadge(product.expiration_date);
                    const primaryWholesale = getPrimaryWholesaleTier(product);
                    return (
                      <tr key={product.id} className="transition hover:bg-sf-light">
                        <td className="px-2.5 py-3 text-sm font-medium text-sf-text xl:px-4">
                          <div className="flex items-center gap-2.5 xl:gap-3">
                            <ProductImage
                              src={product.image_url}
                              alt={product.name}
                              productName={product.name}
                              barcode={product.barcode}
                              category={product.category}
                              showOfferBadge={false}
                              containerClassName="h-10 w-10 shrink-0 rounded-lg bg-slate-50 p-1 border border-slate-200"
                              className="h-full w-full object-contain"
                              loading="lazy"
                            />
                            <div className="min-w-0">
                              <span className="block truncate max-w-[160px] xl:max-w-[220px]" title={product.name}>
                                {product.name}
                              </span>
                              {(expBadge || primaryWholesale || Boolean(product.allow_fractional)) && (
                                <div className="mt-0.5 flex flex-wrap items-center gap-1">
                                  {Boolean(product.allow_fractional) && (
                                    <span className="inline-block rounded-full bg-emerald-100 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                                      ⚖️ Granel
                                    </span>
                                  )}
                                  {primaryWholesale && (
                                    <span className="inline-block rounded-full bg-amber-100 border border-amber-200 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                      🏷️ {primaryWholesale.min_quantity}+ a {formatCentsCOP(primaryWholesale.unit_price_cents)}
                                    </span>
                                  )}
                                  {expBadge && (
                                    <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${expBadge.chipClass}`}>
                                      {expBadge.label}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-2.5 py-3 text-sm xl:px-4">
                          <span className="chip bg-sf-cyan/10 text-sf-cyan">{product.category || 'Sin categoría'}</span>
                        </td>
                        <td className="px-2.5 py-3 text-sm text-gray-600 capitalize xl:px-4">{product.unit || 'unidad'}</td>
                        <td className="hidden px-2.5 py-3 font-mono text-sm text-gray-700 xl:table-cell xl:px-4">{product.barcode ?? '-'}</td>
                        <td className="px-2.5 py-3 text-right text-sm font-medium text-sf-primary xl:px-4">
                          {formatPrice(product.price_cents)}
                        </td>
                        <td className="px-2.5 py-3 text-right text-sm xl:px-4">
                          <div className="flex items-center justify-end gap-1.5 xl:gap-2">
                            <span className={`font-medium ${tone.text}`}>{formatQuantityNumber(product.stock)}</span>
                            {tone.label && <span className={`chip ${tone.chip}`}>{tone.label}</span>}
                          </div>
                        </td>
                        <td className="px-2 py-2 text-center xl:px-4">
                          <div className="flex justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => setKardexProduct(product)}
                              aria-label={`Ver Kardex de ${product.name}`}
                              title="Historial Kardex y Ajuste"
                              className="icon-btn min-h-[44px] min-w-[44px] text-slate-700 hover:bg-slate-100"
                            >
                              <span aria-hidden="true">📋</span>
                            </button>
                            {canEdit && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openShrinkage(product.id)}
                                  aria-label={`Registrar merma de ${product.name}`}
                                  title="Registrar merma / avería"
                                  className="icon-btn min-h-[44px] min-w-[44px] text-amber-700 hover:bg-amber-50"
                                >
                                  <span aria-hidden="true">📉</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEdit(product)}
                                  aria-label={`Editar ${product.name}`}
                                  className="icon-btn min-h-[44px] min-w-[44px] text-sf-primary hover:bg-sf-light"
                                >
                                  <Icon name="pencil" size={18} />
                                </button>
                                {canDelete && (
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(product)}
                                    aria-label={`Eliminar ${product.name}`}
                                    className="icon-btn min-h-[44px] min-w-[44px] text-red-600 hover:bg-red-50"
                                  >
                                    <Icon name="trash" size={18} />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ============================================================== */}
      {/* PESTAÑA 2: CATÁLOGO TÁCTIL Y PASILLOS (RAPPI AISLES + BLINKIT) */}
      {/* ============================================================== */}
      {activeTab === 'catalog' && (
        <div className="space-y-6">
          {/* Matriz Táctil de Pasillos de Abastos (Rappi Aisles Pattern) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                Pasillos de Abastos ({PASILLOS_ABASTOS.length})
              </h2>
              <button
                type="button"
                onClick={() => setSelectedPasillo('all')}
                className={`text-xs font-semibold ${
                  selectedPasillo === 'all' ? 'text-sf-primary underline' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Ver todos ({products.length})
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
              {PASILLOS_ABASTOS.map((pasillo) => {
                const count = pasilloCounts[pasillo.id] || 0;
                const isSelected = selectedPasillo === pasillo.id;
                return (
                  <button
                    key={pasillo.id}
                    type="button"
                    onClick={() => setSelectedPasillo(isSelected ? 'all' : pasillo.id)}
                    aria-pressed={isSelected}
                    className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-all ${
                      isSelected
                        ? 'border-sf-primary bg-sf-primary/5 shadow-sm ring-2 ring-sf-primary'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-2xl" aria-hidden="true">
                        {pasillo.emoji}
                      </span>
                      <span className="chip bg-slate-100 text-[10px] font-bold text-slate-600">{count}</span>
                    </div>
                    <div className="mt-2 min-w-0">
                      <p className="truncate text-xs font-bold text-sf-text">{pasillo.name}</p>
                      <p className="line-clamp-1 text-[10px] text-slate-500">{pasillo.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Buscador y Riel Vertical con Cuadrícula de Tarjetas (Blinkit Pattern) */}
          <div className="flex gap-4">
            {/* Riel Vertical de Categorías a la Izquierda (Blinkit) */}
            <aside className="hidden w-24 shrink-0 flex-col gap-1.5 md:flex" aria-label="Riel de pasillos">
              <button
                type="button"
                onClick={() => setSelectedPasillo('all')}
                aria-pressed={selectedPasillo === 'all'}
                className={`flex flex-col items-center justify-center rounded-xl p-2.5 text-center transition ${
                  selectedPasillo === 'all'
                    ? 'border-2 border-sf-primary bg-sf-primary/10 font-bold text-sf-primary'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="text-xl">🏪</span>
                <span className="mt-1 text-[11px] leading-tight">Todos</span>
                <span className="text-[10px] text-slate-400">({products.length})</span>
              </button>

              {PASILLOS_ABASTOS.map((pasillo) => {
                const count = pasilloCounts[pasillo.id] || 0;
                const isSelected = selectedPasillo === pasillo.id;
                return (
                  <button
                    key={pasillo.id}
                    type="button"
                    onClick={() => setSelectedPasillo(pasillo.id)}
                    aria-pressed={isSelected}
                    className={`flex flex-col items-center justify-center rounded-xl p-2.5 text-center transition ${
                      isSelected
                        ? 'border-2 border-sf-primary bg-sf-primary/10 font-bold text-sf-primary'
                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-xl">{pasillo.emoji}</span>
                    <span className="mt-1 text-[11px] leading-tight">{pasillo.shortName}</span>
                    <span className="text-[10px] text-slate-400">({count})</span>
                  </button>
                );
              })}
            </aside>

            {/* Contenido Central: Buscador, Subfiltros y Tarjetas de Producto */}
            <div className="min-w-0 flex-1 space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1">
                  <Icon
                    name="search"
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                    size={18}
                  />
                  <input
                    type="search"
                    placeholder="Buscar producto en mostrador..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="input pl-9 text-sm"
                  />
                </div>

                {/* Chips de filtro rápido */}
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setQuickFilter('all')}
                    className={`chip text-xs ${
                      quickFilter === 'all' ? 'bg-sf-primary text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    Todos ({filteredProducts.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickFilter(quickFilter === 'offers' ? 'all' : 'offers')}
                    className={`chip text-xs ${
                      quickFilter === 'offers' ? 'bg-sf-primary text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    🏷️ En Oferta
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickFilter(quickFilter === 'low_stock' ? 'all' : 'low_stock')}
                    className={`chip text-xs ${
                      quickFilter === 'low_stock' ? 'bg-red-600 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    ⚠️ Por Agotarse
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickFilter(quickFilter === 'expiring' ? 'all' : 'expiring')}
                    className={`chip text-xs ${
                      quickFilter === 'expiring' ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    ⏰ Por Vencer
                  </button>
                </div>
              </div>

              {/* Cuadrícula de Tarjetas Táctiles (Blinkit) */}
              {filteredProducts.length === 0 ? (
                <div className="card py-12 text-center text-gray-500">
                  No hay productos en esta categoría o búsqueda.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredProducts.map((product) => {
                    const tone = stockTone(product.stock);
                    const expBadge = getExpirationBadge(product.expiration_date);
                    const isInline = inlineEditingId === product.id;

                    return (
                      <div
                        key={product.id}
                        className="card flex flex-col justify-between border border-slate-200/90 p-4 transition hover:border-sf-primary hover:shadow-md"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <ProductImage
                              src={product.image_url}
                              alt={product.name}
                              productName={product.name}
                              barcode={product.barcode}
                              category={product.category}
                              showOfferBadge={false}
                              containerClassName="h-12 w-12 shrink-0 rounded-xl bg-slate-50 p-1 border border-slate-200"
                              className="h-full w-full object-contain"
                              loading="lazy"
                            />
                            <div className="flex flex-wrap items-center justify-end gap-1">
                              <span className="chip bg-slate-100 text-[10px] font-semibold text-slate-700 capitalize">
                                {product.unit || 'unidad'}
                              </span>
                              {Boolean(product.allow_fractional) && (
                                <span className="chip bg-emerald-100 text-[10px] font-bold text-emerald-800 border border-emerald-200">
                                  ⚖️ Granel
                                </span>
                              )}
                              {product.en_oferta ? (
                                <span className="chip bg-red-100 text-[10px] font-bold text-red-700">OFERTA</span>
                              ) : null}
                              {getPrimaryWholesaleTier(product) ? (
                                <span className="chip bg-amber-100 text-[10px] font-bold text-amber-800 border border-amber-200">
                                  🏷️ {getPrimaryWholesaleTier(product)!.min_quantity}+
                                </span>
                              ) : null}
                              {expBadge ? (
                                <span className={`chip text-[10px] font-bold ${expBadge.chipClass}`}>
                                  {expBadge.label}
                                </span>
                              ) : null}
                            </div>
                          </div>

                          <div className="mt-2 min-w-0">
                            <h3 className="truncate text-base font-bold text-sf-text" title={product.name}>
                              {product.name}
                            </h3>
                            <p className="text-xs text-slate-500">{product.category || 'General'}</p>
                          </div>
                        </div>

                        {/* Precio y Stock */}
                        <div className="mt-3 border-t border-slate-100 pt-3">
                          {isInline ? (
                            /* Modo Edición Rápida (Quick Inline Edit) */
                            <div className="space-y-2 rounded-lg bg-sf-light p-2.5 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-slate-700">Stock:</span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setInlineStock(
                                        roundQuantity(Math.max(0, inlineStock - (product.allow_fractional ? 0.5 : 1)), true)
                                      )
                                    }
                                    className="icon-btn h-7 w-7 bg-white text-slate-700 shadow-sm"
                                  >
                                    -
                                  </button>
                                  <span className="w-10 text-center font-bold text-slate-800 tabular-nums">
                                    {formatQuantityNumber(inlineStock)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setInlineStock(
                                        roundQuantity(inlineStock + (product.allow_fractional ? 0.5 : 1), true)
                                      )
                                    }
                                    className="icon-btn h-7 w-7 bg-white text-slate-700 shadow-sm"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-slate-700">Precio (centavos):</span>
                                <input
                                  type="number"
                                  value={inlinePriceCents}
                                  onChange={(e) => setInlinePriceCents(Number(e.target.value) || 0)}
                                  className="w-20 rounded border border-slate-300 bg-white px-2 py-0.5 text-right font-bold"
                                />
                              </div>
                              <div className="flex justify-end gap-1.5 pt-1">
                                <button
                                  type="button"
                                  onClick={() => setInlineEditingId(null)}
                                  className="rounded px-2 py-1 text-slate-500 hover:bg-slate-200"
                                >
                                  Cancelar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => saveInlineEdit(product)}
                                  className="rounded bg-emerald-600 px-3 py-1 font-bold text-white shadow-sm hover:bg-emerald-700"
                                >
                                  Guardar
                                </button>
                              </div>
                            </div>
                          ) : (
                            /* Visualización Normal */
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="text-lg font-bold tabular-nums text-sf-primary">
                                  {formatPrice(product.price_cents)}
                                </p>
                                <p className={`text-xs font-semibold ${tone.text}`}>
                                  {formatQuantityNumber(product.stock)} {product.unit || 'uds.'} disponibles
                                </p>
                              </div>

                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => startInlineEdit(product)}
                                  title="Edición rápida de stock y precio"
                                  className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                >
                                  <span>⚡ Rápido</span>
                                </button>
                              )}
                            </div>
                          )}

                          {/* Switches de Visibilidad (Kiosco / Tienda / Oferta) */}
                          {canEdit && !isInline && (
                            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                              <button
                                type="button"
                                onClick={() => toggleProductFlag(product, 'visible_kiosco')}
                                className={`rounded px-1.5 py-0.5 font-medium transition ${
                                  product.visible_kiosco ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-400'
                                }`}
                              >
                                iPad: {product.visible_kiosco ? 'Sí' : 'No'}
                              </button>

                              <button
                                type="button"
                                onClick={() => toggleProductFlag(product, 'visible_tienda')}
                                className={`rounded px-1.5 py-0.5 font-medium transition ${
                                  product.visible_tienda ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400'
                                }`}
                              >
                                Web: {product.visible_tienda ? 'Sí' : 'No'}
                              </button>

                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => setKardexProduct(product)}
                                  aria-label={`Ver Kardex de ${product.name}`}
                                  className="text-slate-700 hover:underline font-medium"
                                >
                                  Kardex
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openShrinkage(product.id)}
                                  aria-label={`Registrar merma de ${product.name}`}
                                  className="text-amber-700 hover:underline font-medium"
                                >
                                  Merma
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEdit(product)}
                                  aria-label={`Editar ${product.name}`}
                                  className="text-sf-primary hover:underline"
                                >
                                  Editar
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* PESTAÑA 3: COMBOS Y KITS DE MERCADO                             */}
      {/* ============================================================== */}
      {activeTab === 'combos' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-sf-text">Combos y Kits de Mercado</h2>
              <p className="text-xs text-slate-500">
                Agrupa productos para vender paquetes de mercado con descuento y acelerar la facturación
              </p>
            </div>
          </div>

          {combos.length === 0 ? (
            <div className="card py-12 text-center text-slate-500">
              <span className="text-3xl" aria-hidden="true">🎁</span>
              <p className="mt-2 text-sm font-semibold">No hay combos registrados todavía</p>
              {canEdit && (
                <button
                  type="button"
                  onClick={openNewCombo}
                  className="btn-primary mt-3 text-xs"
                >
                  Crear mi primer combo
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {combos.map((c) => {
                const individualSumCents = c.items.reduce(
                  (sum, it) => sum + it.quantity * it.unit_price_cents,
                  0
                );
                const ahorroCents = Math.max(0, individualSumCents - c.price_cents);

                return (
                  <div
                    key={c.id}
                    className="card flex flex-col justify-between border border-slate-200 p-4 transition hover:border-sf-primary hover:shadow-sm"
                  >
                    <div>
                      <div className="flex items-start justify-between">
                        <ProductImage
                          src={c.image_url}
                          alt={c.name}
                          productName={c.name}
                          showOfferBadge={false}
                          containerClassName="h-12 w-12 shrink-0 rounded-xl bg-amber-50 p-1 border border-amber-200"
                          className="h-full w-full object-contain"
                          loading="lazy"
                        />
                        {ahorroCents > 0 && (
                          <span className="chip bg-emerald-100 text-xs font-bold text-emerald-800">
                            Ahorra {formatCentsCOP(ahorroCents)}
                          </span>
                        )}
                      </div>

                      <div className="mt-2">
                        <h3 className="text-base font-bold text-sf-text">{c.name}</h3>
                        <p className="text-xs text-slate-500">{c.description}</p>
                      </div>

                      {/* Lista de productos incluidos */}
                      <div className="mt-3 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700">
                        <p className="mb-1 font-semibold text-slate-900">Incluye ({c.items.length} productos):</p>
                        <ul className="space-y-1">
                          {c.items.map((it) => (
                            <li key={it.product_id} className="flex justify-between">
                              <span>
                                {it.quantity}x {it.product_name}
                              </span>
                              <span className="text-slate-500">
                                {formatCentsCOP(it.quantity * it.unit_price_cents)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-lg font-bold tabular-nums text-sf-primary">
                            {formatCentsCOP(c.price_cents)}
                          </p>
                          {individualSumCents > c.price_cents && (
                            <p className="text-xs text-slate-400 line-through">
                              Antes: {formatCentsCOP(individualSumCents)}
                            </p>
                          )}
                        </div>

                        {canEdit && (
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => openEditCombo(c)}
                              aria-label={`Editar ${c.name}`}
                              className="icon-btn text-sf-primary hover:bg-slate-100"
                            >
                              <Icon name="pencil" size={18} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCombo(c.id, c.name)}
                              aria-label={`Eliminar ${c.name}`}
                              className="icon-btn text-red-600 hover:bg-red-50"
                            >
                              <Icon name="trash" size={18} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Botón flotante en móviles */}
      {canEdit && isMobile && (
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          aria-label="Agregar producto"
          className="fixed right-4 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-sf-primary text-white shadow-lg transition hover:bg-sf-dark bottom-tabbar mb-4"
        >
          <Icon name="plus" size={26} />
        </button>
      )}

      {/* Modal Agregar Producto */}
      <AddProductModal isOpen={showAddModal} onClose={() => setShowAddModal(false)} onAddProduct={handleAddProduct} />

      {/* Modal Mermas y Averías */}
      <ShrinkageModal
        isOpen={showShrinkageModal}
        onClose={() => setShowShrinkageModal(false)}
        products={products}
        initialProductId={shrinkageProductId}
      />

      {/* Modal Kardex Trazable de Inventario */}
      <ProductKardexModal
        isOpen={kardexProduct !== null}
        onClose={() => setKardexProduct(null)}
        product={kardexProduct}
      />

      {/* Escáner de Códigos de Barras */}
      {isScannerOpen && <BarcodeScanner onScan={handleScan} onClose={closeScanner} />}

      {/* Modal Editar Producto Clásico */}
      <Modal
        open={editingProduct !== null}
        onClose={closeEdit}
        title="Editar producto"
        footer={
          <>
            <button type="button" onClick={closeEdit} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" form="edit-product-form" disabled={saving} className="btn-primary">
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </>
        }
      >
        <form
          id="edit-product-form"
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void handleSaveEdit();
          }}
        >
          {editError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {editError}
            </div>
          )}
          <div>
            <label htmlFor="edit-name" className="mb-1 block text-sm font-medium text-gray-700">
              Nombre
            </label>
            <input
              id="edit-name"
              type="text"
              value={editDraft.name}
              onChange={(event) => setEditDraft({ ...editDraft, name: event.target.value })}
              className="input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="edit-price" className="mb-1 block text-sm font-medium text-gray-700">
                Precio (centavos)
              </label>
              <input
                id="edit-price"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={editDraft.price}
                onChange={(event) => setEditDraft({ ...editDraft, price: event.target.value })}
                className="input"
              />
            </div>
            <div>
              <label htmlFor="edit-stock" className="mb-1 block text-sm font-medium text-gray-700">
                Stock
              </label>
              <input
                id="edit-stock"
                type="text"
                inputMode={editDraft.allow_fractional ? 'decimal' : 'numeric'}
                value={editDraft.stock}
                onChange={(event) => setEditDraft({ ...editDraft, stock: event.target.value })}
                className="input"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2.5 text-xs font-semibold text-emerald-950 cursor-pointer">
            <input
              type="checkbox"
              checked={editDraft.allow_fractional}
              onChange={(e) => setEditDraft({ ...editDraft, allow_fractional: e.target.checked })}
              className="h-4 w-4 rounded text-emerald-600 focus:ring-emerald-500"
            />
            <span>⚖️ Permitir venta a granel / por peso (fracciones y por valor COP)</span>
          </label>

          {editingProduct && Number(editDraft.stock.replace(',', '.')) !== editingProduct.stock && (
            <div>
              <label htmlFor="edit-adjustment-reason" className="mb-1 block text-xs font-semibold text-slate-700">
                Motivo del ajuste de stock (se registra en Kardex)
              </label>
              <input
                id="edit-adjustment-reason"
                type="text"
                value={editDraft.adjustment_reason}
                onChange={(e) => setEditDraft({ ...editDraft, adjustment_reason: e.target.value })}
                placeholder="Ej: Conteo físico de bodega"
                className="input text-sm"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="edit-category" className="mb-1 block text-sm font-medium text-gray-700">
                Categoría
              </label>
              <input
                id="edit-category"
                type="text"
                value={editDraft.category}
                onChange={(event) => setEditDraft({ ...editDraft, category: event.target.value })}
                className="input"
              />
            </div>
            <div>
              <label htmlFor="edit-unit" className="mb-1 block text-sm font-medium text-gray-700">
                Unidad de Medida
              </label>
              <select
                id="edit-unit"
                value={editDraft.unit}
                onChange={(e) => setEditDraft({ ...editDraft, unit: e.target.value })}
                className="input"
              >
                <option value="unidad">Unidad</option>
                <option value="libra">Libra (500g)</option>
                <option value="kilo">Kilo (1000g)</option>
                <option value="litro">Litro</option>
                <option value="paquete">Paquete</option>
                <option value="cubeta">Cubeta</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="edit-barcode" className="mb-1 block text-sm font-medium text-gray-700">
              Código de barras
            </label>
            <input
              id="edit-barcode"
              type="text"
              inputMode="numeric"
              value={editDraft.barcode}
              onChange={(event) => setEditDraft({ ...editDraft, barcode: event.target.value })}
              placeholder="EAN-13, UPC-A o QR"
              className="input"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="edit-expiration" className="block text-sm font-medium text-gray-700">
                Fecha de vencimiento (opcional)
              </label>
              {editDraft.expiration_date && (
                <button
                  type="button"
                  onClick={() => setEditDraft({ ...editDraft, expiration_date: '' })}
                  className="text-xs font-medium text-red-600 hover:underline"
                >
                  Limpiar fecha
                </button>
              )}
            </div>
            <input
              id="edit-expiration"
              type="date"
              value={editDraft.expiration_date}
              onChange={(event) => setEditDraft({ ...editDraft, expiration_date: event.target.value })}
              className="input text-base"
            />
          </div>

          {/* Carga Fotográfica desde Celular / Empaque */}
          <ProductPhotoUploader
            imageUrl={editDraft.image_url}
            productName={editDraft.name}
            barcode={editDraft.barcode}
            category={editDraft.category}
            onChange={(newUrl) => setEditDraft({ ...editDraft, image_url: newUrl })}
            onRemove={() => setEditDraft({ ...editDraft, image_url: '' })}
          />

          <WholesaleTiersEditor
            idPrefix="edit-wholesale"
            inputScale="cents"
            tiers={editDraft.wholesale_tiers}
            regularPriceCents={parseNonNegativeInt(editDraft.price) ?? 0}
            onChange={(nextTiers) => setEditDraft({ ...editDraft, wholesale_tiers: nextTiers })}
          />

          <div className="flex gap-4 border-t border-slate-100 pt-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={editDraft.visible_kiosco}
                onChange={(e) => setEditDraft({ ...editDraft, visible_kiosco: e.target.checked })}
                className="rounded text-sf-primary focus:ring-sf-primary"
              />
              Visible en Kiosco iPad
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={editDraft.visible_tienda}
                onChange={(e) => setEditDraft({ ...editDraft, visible_tienda: e.target.checked })}
                className="rounded text-sf-primary focus:ring-sf-primary"
              />
              Visible en Tienda Web
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={editDraft.en_oferta}
                onChange={(e) => setEditDraft({ ...editDraft, en_oferta: e.target.checked })}
                className="rounded text-sf-primary focus:ring-sf-primary"
              />
              En Oferta
            </label>
          </div>
        </form>
      </Modal>

      {/* Modal Crear / Editar Combo de Mercado */}
      <Modal
        open={showComboModal}
        onClose={() => setShowComboModal(false)}
        title={editingCombo ? 'Editar Combo de Mercado' : 'Crear Combo o Kit de Mercado'}
        footer={
          <>
            <button type="button" onClick={() => setShowComboModal(false)} className="btn-secondary">
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSaveCombo}
              disabled={comboSaving}
              className="btn-primary"
            >
              {comboSaving ? 'Guardando...' : 'Guardar Combo'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {comboError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {comboError}
            </div>
          )}

          <div>
            <label htmlFor="combo-name" className="mb-1 block text-sm font-medium text-gray-700">
              Nombre del Combo *
            </label>
            <input
              id="combo-name"
              type="text"
              value={comboName}
              onChange={(e) => setComboName(e.target.value)}
              placeholder="ej: Combo Desayuno Paisa"
              className="input"
            />
          </div>

          <div>
            <label htmlFor="combo-desc" className="mb-1 block text-sm font-medium text-gray-700">
              Descripción / Detalle para el Vecino
            </label>
            <input
              id="combo-desc"
              type="text"
              value={comboDescription}
              onChange={(e) => setComboDescription(e.target.value)}
              placeholder="ej: Chocolate Corona, Quesito y Arepas tela x5"
              className="input"
            />
          </div>

          <div>
            <label htmlFor="combo-price" className="mb-1 block text-sm font-medium text-gray-700">
              Precio Especial del Combo (Pesos COP) *
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-500">
                $
              </span>
              <input
                id="combo-price"
                type="number"
                min="0"
                step="500"
                value={comboPricePesos}
                onChange={(e) => setComboPricePesos(e.target.value)}
                placeholder="9500"
                className="input pl-8 font-bold"
              />
            </div>
          </div>

          <div>
            <label htmlFor="combo-image" className="mb-1 block text-sm font-medium text-gray-700">
              Ilustración del Combo (URL)
            </label>
            <div className="flex items-center gap-2">
              <ProductImage
                src={comboImageUrl}
                alt="Vista previa combo"
                productName={comboName || 'Combo'}
                showOfferBadge={false}
                containerClassName="h-12 w-12 shrink-0 rounded-xl bg-amber-50 p-1 border border-amber-200"
                className="h-full w-full object-contain"
              />
              <input
                id="combo-image"
                type="text"
                value={comboImageUrl}
                onChange={(e) => setComboImageUrl(e.target.value)}
                placeholder="/images/products/combo-desayuno-paisa.svg"
                className="input flex-1 text-xs"
              />
            </div>
          </div>

          {/* Selector de productos existentes */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-700">Productos en este Combo</p>

            {comboItems.length === 0 ? (
              <p className="py-2 text-xs text-slate-400">Selecciona productos abajo para agregarlos al combo.</p>
            ) : (
              <ul className="my-2 divide-y divide-slate-200">
                {comboItems.map((it) => (
                  <li key={it.product_id} className="flex items-center justify-between py-1.5 text-xs">
                    <span className="font-medium text-slate-800">{it.product_name}</span>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleUpdateComboQuantity(it.product_id, -1)}
                          className="h-6 w-6 rounded bg-white font-bold shadow-sm"
                        >
                          -
                        </button>
                        <span className="w-6 text-center font-bold">{it.quantity}</span>
                        <button
                          type="button"
                          onClick={() => handleUpdateComboQuantity(it.product_id, 1)}
                          className="h-6 w-6 rounded bg-white font-bold shadow-sm"
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveComboItem(it.product_id)}
                        className="text-red-500 hover:text-red-700"
                      >
                        ✕
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {/* Selector para agregar producto */}
            <div className="mt-2 border-t border-slate-200 pt-2">
              <label htmlFor="select-combo-product" className="sr-only">
                Agregar producto
              </label>
              <select
                id="select-combo-product"
                onChange={(e) => {
                  const prod = products.find((p) => p.id === e.target.value);
                  if (prod) {
                    handleAddComboItem(prod);
                    e.target.value = '';
                  }
                }}
                defaultValue=""
                className="input text-xs"
              >
                <option value="" disabled>
                  + Selecciona un producto para agregar al combo
                </option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatPrice(p.price_cents)})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </Modal>

      <CatalogBulkImportModal
        isOpen={showBulkImportModal}
        onClose={() => setShowBulkImportModal(false)}
        existingProducts={products}
      />

      <ColombianBasketWizardModal
        isOpen={showBasketWizard}
        onClose={() => setShowBasketWizard(false)}
        existingProducts={products}
      />

      {confirmDialog}
    </section>
  );
};

export default Inventory;
