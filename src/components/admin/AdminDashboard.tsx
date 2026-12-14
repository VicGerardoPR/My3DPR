/* eslint-disable @next/next/no-img-element */
'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { label } from '@/lib/order-label';
import { QuotePhoto } from './QuotePhoto';
import { Orders } from './Orders';
const visible = (p: AdminProduct) =>
  !p.archived_at && !['COMING_SOON', 'OUT_OF_STOCK'].includes(p.status) && p.variants?.some((v) => v.active);
const usd = (n: number) => '$' + Number(n).toFixed(2);

import { useRouter } from 'next/navigation';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Boxes,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  Edit3,
  ImagePlus,
  Loader2,
  LogOut,
  PackagePlus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  ShoppingBag,
  Star,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { FinancialKPIs } from '@/lib/auth';
import type { AdminPermission, AdminRole } from '@/lib/admin-permissions';
import type { CustomRequestStatus, Product, ProductStatus } from '@/types';

type AdminIdentity = { id: string; email: string; fullName: string; role: AdminRole; permissions: AdminPermission[] };
type AdminProduct = Product & { archived_at?: string | null; archived_by?: string | null };
type AdminQuote = {
  id: string;
  request_number: string;
  customer_name: string;
  customer_email: string;
  customer_phone?: string;
  project_name: string;
  description: string;
  desired_size?: string;
  quantity: number;
  colors?: string;
  material?: string;
  deadline?: string;
  budget?: number | null;
  status: CustomRequestStatus;
  files?: unknown[];
  admin_notes?: string | null;
  updated_by?: string | null;
  created_at: string;
  updated_at?: string;
};
type AdminUser = {
  id: string;
  email: string;
  full_name: string;
  role: AdminRole;
  active: boolean;
  invited?: boolean;
  can_reset_password?: boolean;
  email_confirmed?: boolean;
  last_sign_in_at?: string | null;
  created_at: string;
};
type Tab = 'overview' | 'business' | 'products' | 'quotes' | 'team' | 'orders';

const inputClass =
  'w-full rounded-xl border border-brand-dark-border bg-brand-dark px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-brand-cyan';
const labelClass = 'space-y-1 text-xs font-bold text-slate-300';
const productStatuses: ProductStatus[] = ['MADE_TO_ORDER', 'COMING_SOON'];
const quoteStatuses: CustomRequestStatus[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'NEEDS_INFORMATION',
  'QUOTED',
  'APPROVED',
  'REJECTED',
  'CANCELLED',
];
const adminRoles: AdminRole[] = ['SUPER_ADMIN', 'ADMIN', 'CATALOG_MANAGER', 'QUOTE_MANAGER'];

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: 'no-store', ...init });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || 'No fue posible completar la operación.');
  return body as T;
}

function Kpi({ label, value, icon: Icon }: { label: string; value: string; icon: typeof DollarSign }) {
  return (
    <div className="rounded-2xl border border-brand-dark-border bg-brand-dark-card p-4">
      <div className="mb-2 flex items-center gap-2 text-xs text-slate-400">
        <Icon className="h-4 w-4 text-brand-cyan" />
        {label}
      </div>
      <div className="font-heading text-2xl font-black text-slate-100">{value}</div>
    </div>
  );
}

function ProductCreateForm({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (product: AdminProduct) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const result = await api<{ product: AdminProduct }>('/api/admin/products', {
        method: 'POST',
        body: new FormData(event.currentTarget),
      });
      onCreated(result.product);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No fue posible crear el producto.');
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="rounded-2xl border border-brand-cyan/30 bg-brand-dark-card p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-heading font-bold text-slate-100">Nuevo producto</h3>
        <button onClick={onClose} aria-label="Cerrar">
          <X className="h-5 w-5" />
        </button>
      </div>
      <form
        aria-label="Crear producto"
        id="product-create-form"
        onSubmit={submit}
        className="grid grid-cols-1 gap-4 md:grid-cols-2"
      >
        <label className={labelClass}>
          Nombre del producto
          <input id="product-create-name_es" name="name_es" className={inputClass} />
          <span className="block text-[11px] font-normal text-slate-500">
            Si lo dejas vacío, se genera desde la descripción.
          </span>
        </label>
        <label className={labelClass}>
          Nombre en inglés (opcional)
          <input id="product-create-name_en" name="name_en" maxLength={160} className={inputClass} />
        </label>
        <label className={labelClass}>
          Slug
          <input id="product-create-slug" name="slug" placeholder="Se genera desde el nombre" className={inputClass} />
          <span className="block text-[11px] font-normal text-slate-500">Opcional; se genera automáticamente.</span>
        </label>
        <label className={labelClass}>
          SKU
          <input id="product-create-sku" name="sku" placeholder="Se genera automáticamente" className={inputClass} />
        </label>
        <label className={labelClass}>
          Precio
          <input
            id="product-create-price"
            name="price"
            required
            type="number"
            min="0.01"
            step="0.01"
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          Costo
          <input
            id="product-create-cost_price"
            name="cost_price"
            type="number"
            min="0"
            step="0.01"
            className={inputClass}
          />
        </label>

        <label className={labelClass}>
          Material
          <input id="product-create-material" name="material" defaultValue="PLA" className={inputClass} />
        </label>
        <label className={labelClass}>
          Color
          <input id="product-create-color" name="color" defaultValue="Estándar" className={inputClass} />
        </label>
        <label className={labelClass}>
          Tamaño
          <input id="product-create-size" name="size" defaultValue="Estándar" className={inputClass} />
        </label>
        <label className={labelClass}>
          Estado
          <select id="product-create-status" name="status" defaultValue="MADE_TO_ORDER" className={inputClass}>
            {productStatuses.map((status) => (
              <option key={status} value={status}>
                {label(status)}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Imagen principal
          <input
            id="product-create-image"
            name="image"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className={inputClass}
          />
          <span className="block text-[11px] font-normal text-slate-500">
            Opcional; si no la subes se muestra una imagen provisional.
          </span>
        </label>
        <label className={`${labelClass} md:col-span-2`}>
          Descripción del producto
          <textarea
            id="product-create-description_es"
            name="description_es"
            required
            minLength={1}
            rows={3}
            className={inputClass}
          />
          <span className="block text-[11px] font-normal text-slate-500">
            La descripción es obligatoria; el inglés se genera automáticamente.
          </span>
        </label>
        <label className={labelClass}>
          Descripción en inglés (opcional)
          <textarea id="product-create-description_en" name="description_en" maxLength={5000} className={inputClass} />
        </label>
        {error && (
          <p className="md:col-span-2 rounded-xl border border-red-800 bg-red-950/40 p-3 text-xs text-red-300">
            {error}
          </p>
        )}
        <div className="md:col-span-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-brand-dark-border px-4 py-2 text-xs"
          >
            Cancelar
          </button>
          <button
            disabled={saving}
            className="flex items-center gap-2 rounded-xl bg-brand-cyan px-4 py-2 text-xs font-bold text-slate-950"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}Crear producto
          </button>
        </div>
      </form>
    </div>
  );
}

function ProductEditForm({
  product,
  onClose,
  onSaved,
  onUpdated,
}: {
  product: AdminProduct;
  onClose: () => void;
  onSaved: (product: AdminProduct) => void;
  onUpdated: (product: AdminProduct) => void;
}) {
  const [currentProduct, setCurrentProduct] = useState(product);
  useEffect(() => {
    setCurrentProduct(product);
  }, [product]);
  const sortedImages = [...(currentProduct.images || [])].sort((a, b) => a.sort_order - b.sort_order);
  const [draft, setDraft] = useState({
    name_es: product.name_es,
    name_en: product.name_en,
    description_es: product.description_es || '',
    description_en: product.description_en || '',
    price: Number(product.price),
    cost_price: product.cost_price == null ? null : Number(product.cost_price),
    material: product.material,
    color: product.variants?.[0]?.color || 'Estándar',
    size: product.variants?.[0]?.size || 'Estándar',
    status: (product.status === 'COMING_SOON' ? 'COMING_SOON' : 'MADE_TO_ORDER') as ProductStatus,
    is_featured: product.is_featured,
  });

  const [saving, setSaving] = useState(false);
  const [imageSaving, setImageSaving] = useState(false);
  const [error, setError] = useState('');
  const applyImageResult = (updated: AdminProduct) => {
    setCurrentProduct(updated);
    onUpdated(updated);
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const result = await api<{ product: AdminProduct }>(`/api/admin/products/${currentProduct.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      onSaved(result.product);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No fue posible editar.');
    } finally {
      setSaving(false);
    }
  };
  const uploadImages = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setImageSaving(true);
    setError('');
    const form = event.currentTarget;
    try {
      const result = await api<{ product: AdminProduct }>(`/api/admin/products/${currentProduct.id}/images`, {
        method: 'POST',
        body: new FormData(event.currentTarget),
      });
      applyImageResult(result.product);
      form.reset();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No fue posible subir imágenes.');
    } finally {
      setImageSaving(false);
    }
  };
  const updateImages = async (body: Record<string, unknown>) => {
    setImageSaving(true);
    setError('');
    try {
      const result = await api<{ product: AdminProduct }>(`/api/admin/products/${currentProduct.id}/images`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      applyImageResult(result.product);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No fue posible actualizar imágenes.');
    } finally {
      setImageSaving(false);
    }
  };
  const deleteImage = async (imageId: string) => {
    if (!confirm('¿Eliminar esta imagen del producto?')) return;
    setImageSaving(true);
    setError('');
    try {
      const result = await api<{ product: AdminProduct }>(`/api/admin/products/${currentProduct.id}/images`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_id: imageId }),
      });
      applyImageResult(result.product);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No fue posible eliminar la imagen.');
    } finally {
      setImageSaving(false);
    }
  };
  const moveImage = (imageId: string, direction: -1 | 1) => {
    const index = sortedImages.findIndex((image) => image.id === imageId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= sortedImages.length) return;
    const order = [...sortedImages];
    [order[index], order[target]] = [order[target], order[index]];
    void updateImages({ order: order.map((image) => image.id) });
  };
  return (
    <div className="space-y-4 rounded-2xl border border-brand-orange/30 bg-brand-dark-card p-5">
      <div className="mb-4 flex justify-between">
        <h3 className="font-heading font-bold">Editar {currentProduct.name_es}</h3>
        <button onClick={onClose} aria-label="Cerrar edición de producto">
          <X className="h-5 w-5" />
        </button>
      </div>
      <form
        aria-label="Editar producto"
        id="product-edit-form"
        onSubmit={submit}
        className="grid grid-cols-1 gap-4 md:grid-cols-2"
      >
        <label className={labelClass}>
          Nombre ES
          <input
            id="product-edit-name_es"
            name="name_es"
            value={draft.name_es}
            onChange={(e) => setDraft({ ...draft, name_es: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          Nombre EN
          <input
            id="product-edit-name_en"
            name="name_en"
            value={draft.name_en}
            onChange={(e) => setDraft({ ...draft, name_en: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          Precio
          <input
            id="product-edit-price"
            name="price"
            required
            type="number"
            min="0.01"
            step="0.01"
            value={draft.price || ''}
            onChange={(e) => setDraft({ ...draft, price: Number(e.target.value) })}
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          Costo
          <input
            id="product-edit-cost_price"
            name="cost_price"
            type="number"
            min="0"
            step="0.01"
            value={draft.cost_price ?? ''}
            onChange={(e) => setDraft({ ...draft, cost_price: e.target.value === '' ? null : Number(e.target.value) })}
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          Estado
          <select
            id="product-edit-status"
            name="status"
            value={draft.status}
            onChange={(e) => setDraft({ ...draft, status: e.target.value as ProductStatus })}
            className={inputClass}
          >
            {productStatuses.map((status) => (
              <option key={status} value={status}>
                {label(status)}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Material
          <input
            id="product-edit-material"
            name="material"
            value={draft.material}
            onChange={(e) => setDraft({ ...draft, material: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          Color
          <input
            id="product-edit-color"
            name="color"
            value={draft.color}
            onChange={(e) => setDraft({ ...draft, color: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          Tamaño
          <input
            required
            id="product-edit-size"
            name="size"
            value={draft.size}
            className={inputClass}
            onChange={(e) => setDraft({ ...draft, size: e.target.value })}
          />
        </label>
        <label className={`${labelClass} md:col-span-2`}>
          Descripción ES
          <textarea
            id="product-edit-description_es"
            name="description_es"
            rows={3}
            value={draft.description_es}
            onChange={(e) => setDraft({ ...draft, description_es: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className={`${labelClass} md:col-span-2`}>
          Descripción EN
          <textarea
            id="product-edit-description_en"
            name="description_en"
            rows={3}
            value={draft.description_en}
            onChange={(e) => setDraft({ ...draft, description_en: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="flex items-center gap-2 text-xs">
          <input
            id="product-edit-is_featured"
            name="is_featured"
            type="checkbox"
            checked={draft.is_featured}
            onChange={(e) => setDraft({ ...draft, is_featured: e.target.checked })}
          />
          Producto destacado
        </label>
        <div className="md:col-span-2 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl border px-4 py-2 text-xs">
            Cancelar
          </button>
          <button
            disabled={saving || imageSaving}
            className="flex items-center gap-2 rounded-xl bg-brand-orange px-4 py-2 text-xs font-bold text-slate-950"
          >
            <Save className="h-4 w-4" />
            Guardar datos
          </button>
        </div>
      </form>
      <section className="space-y-3 rounded-2xl border border-brand-dark-border bg-brand-dark p-4">
        <div>
          <h4 className="font-heading text-sm font-bold text-slate-100">Imágenes del producto</h4>
          <p className="text-xs text-slate-400">
            Sube hasta 8 fotos por producto, marca la principal y reordénalas para la ficha pública.
          </p>
        </div>
        <form
          aria-label="Subir imágenes del producto"
          id="product-images-upload-form"
          onSubmit={uploadImages}
          className="flex flex-col gap-3 md:flex-row md:items-end"
        >
          <label className={`${labelClass} min-w-0 flex-1`}>
            Añadir imágenes
            <input
              id="product-images-upload"
              name="images"
              style={{ fontSize: '12px', paddingInline: '4px' }}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              required
              multiple
              className={inputClass}
            />
          </label>
          <button
            disabled={saving || imageSaving}
            className="flex items-center justify-center gap-2 rounded-xl bg-brand-cyan px-4 py-2.5 text-xs font-bold text-slate-950"
          >
            <ImagePlus className="h-4 w-4" />
            Subir fotos
          </button>
        </form>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {sortedImages.map((image, index) => (
            <div key={image.id} className="rounded-xl border border-brand-dark-border bg-brand-dark-card p-3">
              <img
                src={image.url}
                alt={image.alt_text || currentProduct.name_es}
                className="mb-3 h-32 w-full rounded-lg object-cover"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={saving || imageSaving || image.is_primary}
                  onClick={() => void updateImages({ primary_image_id: image.id })}
                  className="flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] disabled:opacity-50"
                >
                  <Star className="h-3 w-3" />
                  {image.is_primary ? 'Principal' : 'Hacer principal'}
                </button>
                <button
                  type="button"
                  disabled={saving || imageSaving || index === 0}
                  onClick={() => moveImage(image.id, -1)}
                  aria-label="Mover imagen arriba"
                  className="rounded-lg border px-2 py-1 disabled:opacity-50"
                >
                  <ArrowUp className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  disabled={saving || imageSaving || index === sortedImages.length - 1}
                  onClick={() => moveImage(image.id, 1)}
                  aria-label="Mover imagen abajo"
                  className="rounded-lg border px-2 py-1 disabled:opacity-50"
                >
                  <ArrowDown className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  disabled={saving || imageSaving || sortedImages.length <= 1}
                  aria-label={`Eliminar imagen ${index + 1}`}
                  onClick={() => void deleteImage(image.id)}
                  className="rounded-lg border border-red-800 px-2 py-1 text-red-300 disabled:opacity-50"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
      {error && <p className="rounded-xl border border-red-800 bg-red-950/40 p-3 text-xs text-red-300">{error}</p>}
    </div>
  );
}

export function AdminDashboard({ lang }: { lang: string }) {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminIdentity | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [kpis, setKpis] = useState<FinancialKPIs | null>(null);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [quotes, setQuotes] = useState<AdminQuote[]>([]);
  const [team, setTeam] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [selectedQuote, setSelectedQuote] = useState<AdminQuote | null>(null);
  const can = useCallback((permission: AdminPermission) => admin?.permissions.includes(permission) ?? false, [admin]);

  const [revision, bump] = useState(0);
  const [stale, warn] = useState(false);
  const refreshMetrics = useCallback(async () => {
    try {
      const data = await api<FinancialKPIs>('/api/admin/kpis');
      setKpis(data);
      warn(false);
    } catch {
      setKpis(null);
      warn(true);
    }
  }, []);
  useEffect(() => {
    if (!can('manage_orders')) return;
    const poll = () => {
      if (!document.hidden) void refreshMetrics();
    };
    const id = setInterval(poll, 45000);
    document.addEventListener('visibilitychange', poll);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [can, refreshMetrics]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const me = await api<{ admin: AdminIdentity }>('/api/admin/me');
      setAdmin(me.admin);
      const tasks: Promise<void>[] = [];
      setKpis(null);
      warn(false);
      setProducts([]);
      setQuotes([]);
      setTeam([]);
      setSelectedQuote(null);
      setEditing(null);
      setShowCreate(false);
      bump((v) => v + 1);
      if (me.admin.permissions.includes('manage_orders'))
        tasks.push(api<FinancialKPIs>('/api/admin/kpis').then(setKpis));
      if (me.admin.permissions.includes('manage_products'))
        tasks.push(api<{ products: AdminProduct[] }>('/api/admin/products').then((r) => setProducts(r.products)));
      if (me.admin.permissions.includes('manage_quotes'))
        tasks.push(api<{ quotes: AdminQuote[] }>('/api/admin/quotes').then((r) => setQuotes(r.quotes)));
      if (me.admin.permissions.includes('manage_admins'))
        tasks.push(api<{ admins: AdminUser[] }>('/api/admin/users').then((r) => setTeam(r.admins)));
      const results = await Promise.allSettled(tasks);
      setError(results.flatMap((r) => (r.status === 'rejected' ? [r.reason.message] : [])).join(' '));
    } catch (reason) {
      setAdmin(null);
      const message = reason instanceof Error ? reason.message : 'No fue posible cargar el panel.';
      setError(message);
      if (/sesión|revocado/i.test(message)) router.push(`/${lang}/admin/login`);
    } finally {
      setLoading(false);
    }
  }, [lang, router]);
  useEffect(() => {
    void load();
  }, [load]);

  const replaceProduct = (product: AdminProduct) =>
    setProducts((current) => current.map((item) => (item.id === product.id ? product : item)));
  const archiveProduct = async (product: AdminProduct) => {
    if (!confirm(`¿Quitar “${product.name_es}” del catálogo público? Podrás restaurarlo después.`)) return;
    try {
      const result = await api<{ product: AdminProduct }>(`/api/admin/products/${product.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived: true }),
      });
      replaceProduct(result.product);
      setNotice('Producto archivado y retirado del catálogo.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No fue posible archivar.');
    }
  };
  const deleteProduct = async (product: AdminProduct) => {
    if (
      !confirm(
        `¿Eliminar definitivamente “${product.name_es}”? Se borrarán el producto y sus imágenes, y no se podrá restaurar.`,
      )
    )
      return;
    setError('');
    try {
      const result = await api<{ deleted: boolean; storageCleanupWarning?: boolean }>(
        `/api/admin/products/${product.id}`,
        { method: 'DELETE' },
      );
      if (!result.deleted) throw new Error('No se confirmó la eliminación.');
      setProducts((current) => current.filter((item) => item.id !== product.id));
      if (editing?.id === product.id) setEditing(null);
      setNotice(
        result.storageCleanupWarning
          ? 'Producto eliminado; algunas imágenes requieren limpieza manual.'
          : 'Producto eliminado definitivamente.',
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No fue posible eliminar el producto.');
    }
  };
  const restoreProduct = async (product: AdminProduct) => {
    try {
      const result = await api<{ product: AdminProduct }>(`/api/admin/products/${product.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived: false, status: 'MADE_TO_ORDER' }),
      });
      replaceProduct(result.product);
      setNotice('Producto restaurado.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No fue posible restaurar.');
    }
  };
  const logout = async () => {
    try {
      await api('/api/admin/logout', { method: 'POST' });
    } catch {
      setError('No se pudo cerrar la sesión. Inténtalo nuevamente.');
      return;
    }
    setAdmin(null);
    router.push(`/${lang}/admin/login`);
    router.refresh();
  };
  const availableCount = products.filter(visible).length;
  const activeProducts = useMemo(() => products.filter((product) => !product.archived_at), [products]);
  const missingTranslations = activeProducts.filter(
    (p) =>
      visible(p) &&
      (!p.name_en || p.name_en === p.name_es || (p.description_es && p.description_es === p.description_en)),
  );
  const activeQuoteCount = useMemo(
    () => quotes.filter((quote) => !['COMPLETED', 'CANCELLED', 'REJECTED'].includes(quote.status)).length,
    [quotes],
  );
  const quotedValue = quotes
    .filter((q) => ['QUOTED', 'APPROVED'].includes(q.status))
    .reduce((sum, q) => sum + Number(q.budget || 0), 0);
  const pending = quotes.filter((q) => q.status === 'SUBMITTED').length;
  const manualLoad = () => {
    if ((editing || showCreate || selectedQuote) && !confirm('¿Descartar la edición actual para actualizar?')) return;
    void load();
  };
  const switchTab = (tab: Tab) => {
    if (activeTab === tab) return;
    if ((editing || showCreate || selectedQuote) && !confirm('¿Cerrar el editor y descartar cambios sin guardar?'))
      return;
    setEditing(null);
    setShowCreate(false);
    setSelectedQuote(null);
    setActiveTab(tab);
    setNotice('');
    if (tab === 'quotes' && can('manage_quotes'))
      void api<{ quotes: AdminQuote[] }>('/api/admin/quotes')
        .then((r) => setQuotes(r.quotes))
        .catch(() => setError('No se pudieron actualizar las cotizaciones.'));
  };

  if (loading && !admin)
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-3">
        <Loader2 className="h-7 w-7 animate-spin text-brand-cyan" />
        Cargando panel seguro…
      </div>
    );
  return (
    <div className="[overflow-wrap:anywhere] container mx-auto space-y-6 px-4 py-8">
      <header className="flex flex-col justify-between gap-4 rounded-3xl border border-brand-dark-border bg-brand-dark-card p-5 md:flex-row md:items-center">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl border border-brand-orange/50 bg-brand-orange/10 p-3">
            <ShieldCheck className="h-6 w-6 text-brand-orange" />
          </div>
          <div>
            <h1 className="font-heading text-lg sm:text-2xl font-black">PANEL ADMINISTRATIVO</h1>
            <p className="text-xs text-slate-400">
              {admin?.fullName} · <span className="font-bold text-brand-orange">{admin?.role}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            disabled={loading}
            onClick={manualLoad}
            className="flex items-center gap-2 rounded-xl border border-brand-dark-border px-3 py-2 text-xs"
          >
            <RefreshCw className="h-4 w-4" />
            Actualizar
          </button>
          <button
            onClick={logout}
            className="flex items-center gap-2 rounded-xl border border-red-800 px-3 py-2 text-xs text-red-400"
          >
            <LogOut className="h-4 w-4" />
            Salir
          </button>
        </div>
      </header>
      {(error || notice) && (
        <div
          className={`flex items-center justify-between rounded-xl border p-3 text-xs ${error ? 'border-red-800 bg-red-950/30 text-red-300' : 'border-green-800 bg-green-950/30 text-green-300'}`}
        >
          <span>{error || notice}</span>
          <button
            aria-label="Cerrar aviso"
            onClick={() => {
              setError('');
              setNotice('');
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      <nav className="flex gap-2 flex-wrap border-b border-brand-dark-border pb-2">
        {(
          [
            ['overview', 'Resumen'],
            ...(can('manage_orders')
              ? [
                  ['orders', 'Órdenes'],
                  ['business', 'Negocio'],
                ]
              : []),
            ...(can('manage_products') ? [['products', 'Productos']] : []),
            ...(can('manage_quotes') ? [['quotes', 'Cotizaciones']] : []),
            ...(can('manage_admins') ? [['team', 'Administradores']] : []),
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => switchTab(id)}
            className={`rounded-xl px-4 py-2 text-xs font-bold ${activeTab === id ? 'bg-brand-cyan text-slate-950' : 'text-slate-400 hover:bg-brand-dark-card'}`}
          >
            {label}
          </button>
        ))}
      </nav>

      {stale && <p role="alert">Indicadores sin conexión. Pulsa Actualizar.</p>}
      {can('manage_orders') && kpis && (
        <div aria-live="polite" className="flex flex-wrap gap-4 rounded-2xl bg-brand-dark-card p-4 text-sm">
          <button
            className="text-brand-cyan"
            onClick={() => (activeTab === 'orders' ? bump((v) => v + 1) : switchTab('orders'))}
          >
            Órdenes nuevas · {kpis.ordersPending} · Listas para enviar · {kpis.ready} · Revisar · {kpis.review} →{' '}
            {activeTab === 'orders' ? 'Actualizar lista' : 'Ver órdenes'}
          </button>
          <button onClick={() => (activeTab === 'quotes' ? manualLoad() : switchTab('quotes'))}>
            Solicitudes nuevas · {kpis.customQuotesPending}
          </button>
          <small>Indicadores cada 45 s con la pestaña visible</small>
        </div>
      )}
      {activeTab === 'orders' && can('manage_orders') && (
        <Orders refresh={revision} changed={() => void refreshMetrics()} />
      )}
      {activeTab === 'overview' && (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {can('manage_orders') && kpis && (
            <>
              <Kpi label="Cobros netos del mes" value={usd(kpis.salesMonth)} icon={DollarSign} />
              <Kpi label="Órdenes por completar" value={String(kpis.ordersActive)} icon={ShoppingBag} />
              <Kpi label="En producción" value={String(kpis.ordersInProduction)} icon={Boxes} />
            </>
          )}
          {can('manage_products') && <Kpi label="Productos publicados" value={String(availableCount)} icon={Boxes} />}
          {can('manage_quotes') && (
            <>
              <Kpi label="Cotizaciones activas" value={String(activeQuoteCount)} icon={ClipboardList} />
              <Kpi
                label="Solicitudes por revisar"
                value={String(kpis?.customQuotesPending ?? pending)}
                icon={ClipboardList}
              />
            </>
          )}
        </section>
      )}
      {activeTab === 'business' && can('manage_orders') && kpis && (
        <section className="space-y-4">
          <h2>Mes en curso · Hora de Puerto Rico</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi label="Cobros menos reembolsos" value={usd(kpis.salesMonth)} icon={DollarSign} />
            <Kpi label="Órdenes cobradas" value={String(kpis.ordersTotal)} icon={ShoppingBag} />
            <Kpi label="Ticket promedio neto" value={usd(kpis.aov)} icon={BarChart3} />
            <Kpi label="Reembolsos" value={usd(kpis.refunds)} icon={DollarSign} />
            <Kpi label="Envío cobrado" value={usd(kpis.shipping)} icon={DollarSign} />
            <Kpi label="Impuestos cobrados" value={usd(kpis.tax)} icon={DollarSign} />
            <Kpi label="Cotizadas y aprobadas abiertas" value={usd(quotedValue)} icon={ClipboardList} />
          </div>
          <p className="text-sm">
            Se incluyen solo pagos reales de Stripe en USD cobrados este mes, con sus reembolsos. El promedio incluye
            órdenes reembolsadas. Los importes incluyen envío e impuestos. Las cotizaciones se muestran aparte.
          </p>
          <h2>Alertas de catálogo · Revisar inglés ({missingTranslations.length})</h2>
          {missingTranslations.map((p) => (
            <p key={p.id}>{p.name_es}</p>
          ))}
        </section>
      )}

      {activeTab === 'products' && can('manage_products') && (
        <section className="space-y-4">
          {showCreate && (
            <ProductCreateForm
              onClose={() => setShowCreate(false)}
              onCreated={(product) => {
                setProducts((current) => [product, ...current]);
                setShowCreate(false);
                setNotice('Producto creado.');
              }}
            />
          )}
          {editing && (
            <ProductEditForm
              key={editing.id}
              product={editing}
              onClose={() => setEditing(null)}
              onUpdated={(product) => {
                replaceProduct(product);
                setEditing(product);
                setNotice('Imágenes del producto actualizadas.');
              }}
              onSaved={(product) => {
                replaceProduct(product);
                setEditing(null);
                setNotice('Producto actualizado.');
              }}
            />
          )}
          <div className="rounded-3xl border border-brand-dark-border bg-brand-dark-card p-5">
            <div className="mb-4 flex flex-wrap gap-3 items-center justify-between">
              <div>
                <h2 className="font-heading text-lg font-bold">Catálogo actual</h2>
                <p className="text-xs text-slate-400">
                  Publicados · {availableCount} / Ocultos · {activeProducts.length - availableCount} / Archivados ·{' '}
                  {products.length - activeProducts.length}
                </p>
              </div>
              <button
                onClick={() => {
                  if (editing && !confirm('¿Descartar la edición actual?')) return;
                  setShowCreate(true);
                  setEditing(null);
                  document.documentElement.scrollTop = 0;
                }}
                className="flex items-center gap-2 rounded-xl bg-brand-cyan px-4 py-2 text-xs font-bold text-slate-950"
              >
                <PackagePlus className="h-4 w-4" />
                Añadir producto
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="hidden lg:table-header-group border-b border-brand-dark-border text-slate-400">
                  <tr>
                    <th className="p-3">Producto</th>
                    <th>SKU</th>
                    <th>Precio</th>
                    <th>Estado</th>
                    <th>Visibilidad</th>
                    <th className="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id} className="grid gap-2 py-3 lg:table-row border-b border-brand-dark-border/60">
                      <td className="p-3 font-bold">{product.name_es}</td>
                      <td className="font-mono text-brand-cyan">{product.sku}</td>
                      <td>${Number(product.price).toFixed(2)}</td>
                      <td>{label(product.status)}</td>
                      <td>
                        {product.archived_at ? (
                          <span className="text-red-400">Archivado</span>
                        ) : !visible(product) ? (
                          <span>Oculto</span>
                        ) : (
                          <span className="text-green-400">Publicado</span>
                        )}
                      </td>
                      <td>
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => {
                              if ((editing || showCreate) && !confirm('¿Descartar la edición actual?')) return;
                              setEditing(product);
                              setShowCreate(false);
                              document.documentElement.scrollTop = 0;
                            }}
                            className="rounded-lg p-2 text-brand-cyan"
                            title="Editar"
                            aria-label={`Editar ${product.name_es}`}
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          {product.archived_at ? (
                            <button
                              onClick={() => void restoreProduct(product)}
                              className="rounded-lg p-2 text-green-400"
                              title="Restaurar"
                              aria-label={`Restaurar ${product.name_es}`}
                            >
                              <RotateCcw className="h-4 w-4" />
                            </button>
                          ) : (
                            <button
                              onClick={() => void archiveProduct(product)}
                              className="rounded-lg p-2 text-red-400"
                              title="Archivar"
                              aria-label={`Archivar ${product.name_es}`}
                            >
                              <Archive className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            onClick={() => void deleteProduct(product)}
                            className="rounded-lg p-2 text-red-300 hover:bg-red-950/50"
                            title="Eliminar definitivamente"
                            aria-label={`Eliminar definitivamente ${product.name_es}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {activeTab === 'quotes' && can('manage_quotes') && (
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_1.2fr]">
          <div className="space-y-3">
            {quotes.length === 0 ? (
              <div className="rounded-2xl border p-8 text-center text-sm text-slate-400">No hay cotizaciones.</div>
            ) : (
              quotes.map((quote) => (
                <button
                  key={quote.id}
                  onClick={() => {
                    if (!selectedQuote || confirm('¿Descartar la edición actual?')) setSelectedQuote({ ...quote });
                  }}
                  className={`w-full rounded-2xl border p-4 text-left ${selectedQuote?.id === quote.id ? 'border-brand-cyan bg-brand-cyan/5' : 'border-brand-dark-border bg-brand-dark-card'}`}
                >
                  <div className="flex justify-between">
                    <b>{quote.request_number}</b>
                    <span className="text-brand-orange">{label(quote.status)}</span>
                  </div>
                  <p className="mt-1 text-sm">{quote.project_name}</p>
                  {!!quote.files?.length && <span className="text-xs text-brand-cyan">Foto adjunta</span>}
                  <p className="text-xs text-slate-400">
                    {quote.customer_name} · {quote.quantity} unidad(es)
                  </p>
                </button>
              ))
            )}
          </div>
          {selectedQuote ? (
            <QuoteEditor
              key={selectedQuote.id}
              quote={selectedQuote}
              onSaved={(quote) => {
                setQuotes((current) => current.map((item) => (item.id === quote.id ? quote : item)));
                setSelectedQuote(null);
                if (can('manage_orders')) void refreshMetrics();
                setNotice('Cotización actualizada.');
              }}
            />
          ) : (
            <div className="rounded-2xl border border-brand-dark-border bg-brand-dark-card p-8 text-center text-sm text-slate-400">
              Selecciona una cotización para ver sus detalles.
            </div>
          )}
        </section>
      )}

      {activeTab === 'team' && can('manage_admins') && (
        <TeamManager currentAdmin={admin!} team={team} setTeam={setTeam} setNotice={setNotice} setError={setError} />
      )}
    </div>
  );
}

function QuoteEditor({ quote, onSaved }: { quote: AdminQuote; onSaved: (quote: AdminQuote) => void }) {
  const [status, setStatus] = useState(quote.status);
  const [budget, setBudget] = useState(quote.budget == null ? '' : String(quote.budget));
  const [notes, setNotes] = useState(quote.admin_notes || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    setStatus(quote.status);
    setBudget(quote.budget == null ? '' : String(quote.budget));
    setNotes(quote.admin_notes || '');
  }, [quote]);
  const save = async () => {
    if (['QUOTED', 'APPROVED'].includes(status) && !(Number(budget) > 0)) {
      setError('Indica el importe antes de cotizar o aprobar.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const result = await api<{ quote: AdminQuote }>(`/api/admin/quotes/${quote.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: quoteStatuses.includes(status) ? status : undefined,
          budget: budget === '' ? null : Number(budget),
          admin_notes: notes || null,
        }),
      });
      onSaved(result.quote);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No fue posible guardar.');
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="min-w-0 space-y-4 rounded-2xl border border-brand-dark-border bg-brand-dark-card p-5">
      <div>
        <h2 className="font-heading text-lg font-bold">{quote.project_name}</h2>
        <p className="text-xs text-slate-400">
          {quote.request_number} · {new Date(quote.created_at).toLocaleString('es-PR')}
        </p>
      </div>
      <div className="grid gap-3 text-sm md:grid-cols-2">
        <p>
          <b>Cliente:</b> {quote.customer_name}
        </p>
        <a
          className="underline text-brand-cyan"
          href={
            'mailto:' +
            encodeURIComponent(quote.customer_email) +
            '?subject=' +
            encodeURIComponent('MY3DPR · ' + quote.request_number) +
            '&body=' +
            encodeURIComponent(
              quote.project_name + ' · ' + label(quote.status) + (quote.budget ? ' · ' + usd(quote.budget) : ''),
            )
          }
        >
          Preparar correo · {quote.customer_email}
        </a>
        <p>Colores · {quote.colors || '—'}</p>
        <p>Fecha solicitada · {quote.deadline || '—'}</p>
        <p>
          <b>Teléfono:</b> {quote.customer_phone || '—'}
        </p>
        <p>
          <b>Cantidad:</b> {quote.quantity}
        </p>
        <p>
          <b>Material:</b> {quote.material || '—'}
        </p>
        <p>
          <b>Tamaño:</b> {quote.desired_size || '—'}
        </p>
      </div>
      <div className="rounded-xl bg-brand-dark p-4 text-sm whitespace-pre-wrap">{quote.description}</div>
      {!!quote.files?.length && <QuotePhoto key={quote.id} id={quote.id} file={quote.files[0]} />}
      <label className={labelClass}>
        Estado
        <select
          id="quote-edit-status"
          name="status"
          value={status}
          onChange={(e) => setStatus(e.target.value as CustomRequestStatus)}
          className={inputClass}
        >
          {!quoteStatuses.includes(quote.status) && <option value={quote.status}>{label(quote.status)}</option>}
          {quoteStatuses.map((value) => (
            <option value={value} key={value}>
              {label(value)}
            </option>
          ))}
        </select>
      </label>
      <label className={labelClass}>
        Presupuesto / cotización estimada
        <input
          id="quote-edit-budget"
          name="budget"
          type="number"
          min="0"
          step="0.01"
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
          className={inputClass}
        />
      </label>
      <label className={labelClass}>
        Notas internas
        <textarea
          id="quote-edit-admin_notes"
          name="admin_notes"
          rows={5}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className={inputClass}
        />
      </label>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <button
        onClick={() => void save()}
        disabled={saving}
        className="flex items-center gap-2 rounded-xl bg-brand-cyan px-4 py-2 text-xs font-bold text-slate-950"
      >
        <Save className="h-4 w-4" />
        Guardar cotización
      </button>
      <p className="text-xs text-slate-400">
        Guardar no envía correos ni confirma pagos. Prepara el correo después de guardar. Antes de fabricar, verifica el
        cobro en Órdenes.
      </p>
    </div>
  );
}

function TeamManager({
  currentAdmin,
  team,
  setTeam,
  setNotice,
  setError,
}: {
  currentAdmin: AdminIdentity;
  team: AdminUser[];
  setTeam: React.Dispatch<React.SetStateAction<AdminUser[]>>;
  setNotice: (value: string) => void;
  setError: (value: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState<string | null>(null);
  const resetPassword = async (person: AdminUser) => {
    if (!confirm(`¿Enviar un enlace seguro de restablecimiento a ${person.email}?`)) return;
    setResetting(person.id);
    setError('');
    try {
      await api(`/api/admin/users/${person.id}/reset-password`, { method: 'POST' });
      setNotice('Enlace enviado por correo. Solo el destinatario puede elegir su contraseña.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No fue posible enviar el enlace.');
    } finally {
      setResetting(null);
    }
  };
  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    const data = new FormData(event.currentTarget);
    try {
      const result = await api<{ admin: AdminUser; invited: boolean }>('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: data.get('email'), full_name: data.get('full_name'), role: data.get('role') }),
      });
      setTeam((current) => [...current.filter((person) => person.id !== result.admin.id), result.admin]);
      setAdding(false);
      setNotice(
        result.invited
          ? 'Administrador añadido; se envió una invitación por correo.'
          : 'Acceso administrativo concedido a una cuenta existente.',
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No fue posible añadir.');
    } finally {
      setSaving(false);
    }
  };
  const update = async (person: AdminUser, changes: Partial<Pick<AdminUser, 'role' | 'active'>>) => {
    if (changes.role && !confirm('¿Asignar ' + changes.role + ' a ' + person.email + '?')) return;
    try {
      const result = await api<{ admin: AdminUser }>(`/api/admin/users/${person.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changes),
      });
      setTeam((current) => current.map((item) => (item.id === person.id ? { ...item, ...result.admin } : item)));
      setNotice('Permisos administrativos actualizados.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No fue posible actualizar.');
    }
  };
  return (
    <section className="space-y-4">
      {adding && (
        <div className="rounded-2xl border border-brand-cyan/30 bg-brand-dark-card p-5">
          <form
            aria-label="Invitar administrador"
            id="admin-invite-form"
            onSubmit={add}
            className="grid gap-4 md:grid-cols-3"
          >
            <label className={labelClass}>
              Nombre completo
              <input id="admin-invite-full_name" name="full_name" required className={inputClass} />
            </label>
            <label className={labelClass}>
              Correo
              <input id="admin-invite-email" name="email" type="email" required className={inputClass} />
            </label>
            <label className={labelClass}>
              Rol
              <select id="admin-invite-role" name="role" required defaultValue="" className={inputClass}>
                <option value="" disabled>
                  Elige un rol
                </option>
                {adminRoles.map((role) => (
                  <option key={role}>{role}</option>
                ))}
              </select>
            </label>
            <p className="md:col-span-3 text-xs">
              CATALOG_MANAGER gestiona productos. QUOTE_MANAGER gestiona cotizaciones. ADMIN y SUPER_ADMIN también
              gestionan órdenes y ven cobros. Solo el propietario gestiona el equipo.
            </p>
            <div className="md:col-span-3 flex justify-end gap-2">
              <button type="button" onClick={() => setAdding(false)} className="rounded-xl border px-4 py-2 text-xs">
                Cancelar
              </button>
              <button
                disabled={saving}
                className="flex items-center gap-2 rounded-xl bg-brand-cyan px-4 py-2 text-xs font-bold text-slate-950"
              >
                <UserPlus className="h-4 w-4" />
                Añadir e invitar
              </button>
            </div>
          </form>
        </div>
      )}
      <div className="rounded-3xl border border-brand-dark-border bg-brand-dark-card p-5">
        <div className="mb-4 flex flex-wrap gap-3 justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-heading text-lg font-bold">
              <Users className="h-5 w-5 text-brand-cyan" />
              Equipo administrativo
            </h2>
            <p className="text-xs text-slate-400">
              Solo el propietario puede invitar, gestionar acceso o enviar enlaces de restablecimiento.
            </p>
          </div>
          <button
            onClick={() => setAdding(true)}
            className="flex items-center gap-2 rounded-xl bg-brand-cyan px-4 py-2 text-xs font-bold text-slate-950"
          >
            <UserPlus className="h-4 w-4" />
            Agregar persona
          </button>
        </div>
        <div className="space-y-3">
          {team.map((person) => (
            <div
              key={person.id}
              className="grid items-center gap-3 rounded-2xl border border-brand-dark-border p-4 lg:grid-cols-[minmax(0,1fr)_220px_120px]"
            >
              <div>
                <div>
                  {currentAdmin.permissions.includes('manage_admins') &&
                    person.can_reset_password &&
                    person.active &&
                    person.id !== currentAdmin.id && (
                      <button
                        type="button"
                        disabled={resetting !== null}
                        onClick={() => void resetPassword(person)}
                        className="mb-2 rounded border px-3 py-2 text-xs"
                      >
                        {resetting === person.id ? 'Enviando…' : 'Restablecer por email'}
                      </button>
                    )}
                </div>
                <p className="font-bold">
                  {person.full_name}{' '}
                  {person.id === currentAdmin.id && <span className="text-xs text-brand-cyan">(Tú)</span>}
                </p>
                <p className="text-xs text-slate-400">{person.email}</p>
                <p className="text-[10px] text-slate-500">
                  {person.email_confirmed
                    ? 'Correo confirmado'
                    : person.invited
                      ? 'Invitación pendiente'
                      : 'Sin cuenta Auth detectada'}
                </p>
              </div>
              <select
                id={`admin-role-${person.id}`}
                name={`admin-role-${person.id}`}
                aria-label={`Rol de ${person.email}`}
                disabled={person.id === currentAdmin.id || !person.active}
                value={person.role}
                onChange={(e) => void update(person, { role: e.target.value as AdminRole })}
                className={inputClass}
              >
                {adminRoles.map((role) => (
                  <option key={role}>{role}</option>
                ))}
              </select>
              <div className="flex justify-end">
                {person.active ? (
                  <button
                    aria-label={`Revocar acceso de ${person.email}`}
                    disabled={person.id === currentAdmin.id}
                    onClick={() => {
                      if (confirm(`¿Revocar el acceso de ${person.full_name}?`)) void update(person, { active: false });
                    }}
                    className="flex items-center gap-1 text-xs text-red-400 disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                    Revocar
                  </button>
                ) : (
                  <button
                    aria-label={`Reactivar acceso de ${person.email}`}
                    onClick={() => void update(person, { active: true })}
                    className="flex items-center gap-1 text-xs text-green-400"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Reactivar
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
