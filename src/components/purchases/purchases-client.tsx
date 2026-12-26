"use client";

import { useState, useEffect } from "react";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { Pagination } from "@/components/ui/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatRupiah } from "@/lib/utils";
import {
  Plus,
  Search,
  Eye,
  Edit2,
  Trash2,
  Calendar,
  UserCheck,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import {
  PurchaseView,
  PurchaseFormOptionSupplier,
  PurchaseFormOptionIngredient,
  createPurchaseAction,
  updatePurchaseAction,
  deletePurchaseAction,
} from "@/actions/purchases";

interface FormItemRow {
  ingredientId: number;
  ingredientName: string;
  quantity: string;
  unitSymbol: string;
  unitPrice: string;
  subtotal: number;
}

const sanitizeDecimalInput = (value: string) => {
  const cleaned = value.replace(/[^0-9.]/g, "");
  const parts = cleaned.split(".");
  return parts.length > 2 ? `${parts[0]}.${parts.slice(1).join("")}` : cleaned;
};

interface IngredientDatalistInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  ingredients: PurchaseFormOptionIngredient[];
}

function IngredientDatalistInput({
  id,
  value,
  onChange,
  ingredients,
}: IngredientDatalistInputProps) {
  const listId = `${id}-list`;
  const query = value.trim().toLowerCase();
  const matchingIngredients = query
    ? ingredients.filter((ing) => ing.name.toLowerCase().includes(query))
    : [];

  return (
    <>
      <Input
        id={id}
        list={query ? listId : undefined}
        className="h-8 text-xs"
        placeholder="Ketik nama bahan..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {query && matchingIngredients.length > 0 && (
        <datalist id={listId}>
          {matchingIngredients.map((ing) => (
            <option key={ing.id} value={ing.name}>
              {ing.unitSymbol}
            </option>
          ))}
        </datalist>
      )}
    </>
  );
}

interface PurchasesClientProps {
  initialPurchases: PurchaseView[];
  suppliers: PurchaseFormOptionSupplier[];
  ingredients: PurchaseFormOptionIngredient[];
}

export function PurchasesClient({
  initialPurchases,
  suppliers,
  ingredients,
}: PurchasesClientProps) {
  const { success, error } = useToast();

  const [purchases, setPurchases] = useState<PurchaseView[]>(initialPurchases);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modals state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState<PurchaseView | null>(null);

  // Form state
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [supplierId, setSupplierId] = useState<number>(suppliers[0]?.id || 0);
  const [notes, setNotes] = useState("");
  const [formItems, setFormItems] = useState<FormItemRow[]>([]);

  const buildDefaultItem = (): FormItemRow => ({
    ingredientId: 0,
    ingredientName: "",
    quantity: "1",
    unitSymbol: "",
    unitPrice: "",
    subtotal: 0,
  });

  const handleOpenAdd = () => {
    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const randomSuffix = String(Math.floor(100 + Math.random() * 900));
    setInvoiceNumber(`PO-${todayStr}-${randomSuffix}`);
    setPurchaseDate(new Date().toISOString().slice(0, 10));
    setSupplierId(suppliers[0]?.id || 0);
    setNotes("");
    setFormItems([buildDefaultItem()]);
    setIsAddOpen(true);
  };

  const handleOpenDetail = (p: PurchaseView) => {
    setSelectedPurchase(p);
    setIsDetailOpen(true);
  };

  const handleOpenEdit = (p: PurchaseView) => {
    setSelectedPurchase(p);
    setInvoiceNumber(p.invoiceNumber);
    setPurchaseDate(p.purchaseDate);
    setSupplierId(p.supplierId);
    setNotes(p.notes);
    setFormItems(
      p.items.map((it) => ({
        ingredientId: it.ingredientId,
        ingredientName: it.ingredientName,
        quantity: String(it.quantity),
        unitSymbol: it.unitSymbol,
        unitPrice: String(it.unitPrice),
        subtotal: it.subtotal,
      }))
    );
    setIsEditOpen(true);
  };

  const handleOpenDelete = (p: PurchaseView) => {
    setSelectedPurchase(p);
    setIsDeleteOpen(true);
  };

  const handleAddItemRow = () => {
    setFormItems([...formItems, buildDefaultItem()]);
  };

  const handleRemoveItemRow = (index: number) => {
    if (formItems.length === 1) {
      error("Perhatian", "Pembelian harus memiliki minimal 1 item");
      return;
    }
    setFormItems(formItems.filter((_, i) => i !== index));
  };

  const handleItemChange = (
    index: number,
    field: "ingredientName" | "quantity" | "unitPrice",
    value: string
  ) => {
    const updated = [...formItems];
    const item = { ...updated[index] };

    if (field === "ingredientName") {
      item.ingredientName = value;
      const matched = ingredients.find(
        (ing) => ing.name.toLowerCase() === value.trim().toLowerCase()
      );
      if (matched) {
        item.ingredientId = matched.id;
        item.ingredientName = matched.name;
        item.unitSymbol = matched.unitSymbol;
        item.unitPrice = String(matched.pricePerUnit);
        item.subtotal = (parseFloat(item.quantity) || 0) * matched.pricePerUnit;
      } else {
        item.ingredientId = 0;
        item.unitSymbol = "";
      }
    } else if (field === "quantity") {
      item.quantity = sanitizeDecimalInput(value);
      item.subtotal = (parseFloat(item.quantity) || 0) * (parseFloat(item.unitPrice) || 0);
    } else if (field === "unitPrice") {
      item.unitPrice = sanitizeDecimalInput(value);
      item.subtotal = (parseFloat(item.quantity) || 0) * (parseFloat(item.unitPrice) || 0);
    }

    updated[index] = item;
    setFormItems(updated);
  };

  const totalCalculatedAmount = formItems.reduce((acc, curr) => acc + curr.subtotal, 0);

  const handleSavePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoiceNumber.trim()) {
      error("Gagal", "Nomor invoice wajib diisi");
      return;
    }
    if (!supplierId) {
      error("Gagal", "Supplier wajib dipilih");
      return;
    }
    if (formItems.some((i) => !i.ingredientId || (parseFloat(i.quantity) || 0) <= 0)) {
      error("Gagal", "Pastikan seluruh bahan dipilih dan jumlah lebih dari 0");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createPurchaseAction({
        invoiceNumber,
        purchaseDate,
        supplierId,
        notes,
        items: formItems.map((i) => ({
          ingredientId: i.ingredientId,
          quantity: parseFloat(i.quantity) || 0,
          unitPrice: parseFloat(i.unitPrice) || 0,
        })),
      });

      if (!res.success || !res.data) {
        error("Gagal Menyimpan", res.error || "Terjadi kesalahan saat mencatat pembelian");
        return;
      }

      setPurchases([res.data, ...purchases]);
      setIsAddOpen(false);
      success(
        "Pembelian & Stok Tersimpan",
        `Invoice ${res.data.invoiceNumber} (${formatRupiah(res.data.totalAmount)}) otomatis menambah stok & dicatat di Keuangan.`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPurchase) return;
    if (formItems.some((i) => !i.ingredientId || (parseFloat(i.quantity) || 0) <= 0)) {
      error("Gagal", "Pastikan seluruh bahan dipilih dan jumlah lebih dari 0");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await updatePurchaseAction(selectedPurchase.id, {
        invoiceNumber,
        purchaseDate,
        supplierId,
        notes,
        items: formItems.map((i) => ({
          ingredientId: i.ingredientId,
          quantity: parseFloat(i.quantity) || 0,
          unitPrice: parseFloat(i.unitPrice) || 0,
        })),
      });

      if (!res.success || !res.data) {
        error("Gagal Memperbarui", res.error || "Terjadi kesalahan");
        return;
      }

      const updatedItem = res.data;
      setPurchases((prev) =>
        prev.map((p) => (p.id === selectedPurchase.id ? updatedItem : p))
      );
      setIsEditOpen(false);
      success(
        "Pembelian Diperbarui",
        `Invoice ${updatedItem.invoiceNumber}, stok bahan, dan catatan kas keuangan telah disinkronkan.`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedPurchase) return;
    setIsSubmitting(true);
    try {
      const res = await deletePurchaseAction(selectedPurchase.id);
      if (!res.success) {
        error("Gagal Menghapus", res.error || "Tidak dapat membatalkan pembelian");
        setIsDeleteOpen(false);
        return;
      }

      setPurchases((prev) => prev.filter((p) => p.id !== selectedPurchase.id));
      setIsDeleteOpen(false);
      success(
        "Pembelian Dibatalkan",
        `Invoice ${selectedPurchase.invoiceNumber} dihapus, stok dikembalikan & pengeluaran kas dibatalkan.`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredPurchases = purchases.filter(
    (p) =>
      p.invoiceNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.supplierName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.notes.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const totalPages = Math.ceil(filteredPurchases.length / ITEMS_PER_PAGE) || 1;
  const paginatedPurchases = filteredPurchases.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <>
      <Header
        title="Pembelian Bahan Baku"
        subtitle="Catat pengadaan bahan, penambahan stok otomatis, dan integrasi pengeluaran keuangan"
      />
      <div className="p-6 space-y-6 w-full">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
            <Input
              placeholder="Cari nomor invoice / supplier..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9"
            />
          </div>
          <Button
            onClick={handleOpenAdd}
            disabled={suppliers.length === 0 || ingredients.length === 0}
            className="gap-2 bg-amber-600 hover:bg-amber-700 text-white shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Catat Pembelian Baru
          </Button>
        </div>

        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">No</TableHead>
                  <TableHead>No. Invoice</TableHead>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Supplier</TableHead>
                  <TableHead>Jumlah Item</TableHead>
                  <TableHead>Total Pembelian</TableHead>
                  <TableHead>Integrasi Kas</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPurchases.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      Tidak ada riwayat pembelian yang sesuai.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedPurchases.map((item, idx) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium text-muted-foreground">
                        {(currentPage - 1) * ITEMS_PER_PAGE + idx + 1}
                      </TableCell>
                      <TableCell>
                        <span className="font-semibold text-foreground font-mono">
                          {item.invoiceNumber}
                        </span>
                        <p className="text-xs text-muted-foreground truncate max-w-xs mt-0.5">
                          {item.notes || "-"}
                        </p>
                      </TableCell>
                      <TableCell className="text-sm">{item.purchaseDateFormatted}</TableCell>
                      <TableCell className="font-medium">{item.supplierName}</TableCell>
                      <TableCell>
                        <span className="text-xs font-semibold bg-muted px-2 py-1 rounded">
                          {item.totalItems} Bahan
                        </span>
                      </TableCell>
                      <TableCell className="font-bold text-foreground">
                        {formatRupiah(item.totalAmount)}
                      </TableCell>
                      <TableCell>
                        {item.hasFinanceTransaction ? (
                          <Badge variant="success" className="gap-1 text-[10px]">
                            <CheckCircle2 className="w-3 h-3" />
                            Tercatat di Kas
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px]">
                            Manual
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenDetail(item)}
                            className="h-8 px-2.5 text-xs gap-1 border-orange-200 text-orange-600 hover:bg-amber-600 hover:text-white hover:border-amber-600 active:bg-amber-700 transition-colors"
                            title="Lihat Detail Faktur"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Detail
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenEdit(item)}
                            className="h-8 px-2.5 text-xs gap-1 border-amber-200 text-amber-600 hover:bg-amber-600 hover:text-white hover:border-amber-600 active:bg-amber-700 transition-colors"
                            title="Edit Pembelian"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenDelete(item)}
                            className="h-8 px-2.5 text-xs gap-1 border-rose-200 text-rose-600 hover:bg-amber-600 hover:text-white hover:border-amber-600 active:bg-amber-700 transition-colors"
                            title="Batalkan / Hapus"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Hapus
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              totalItems={filteredPurchases.length}
              itemsPerPage={ITEMS_PER_PAGE}
            />
          </CardContent>
        </Card>
      </div>

      {/* Modal Detail Pembelian */}
      <Modal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        title={`Faktur Pembelian ${selectedPurchase?.invoiceNumber}`}
        description="Rincian barang yang dibeli dan total tagihan supplier"
        maxWidth="lg"
      >
        {selectedPurchase && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-xs p-3 bg-muted/40 rounded-lg">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-amber-600" />
                <div>
                  <span className="text-muted-foreground block">Supplier:</span>
                  <span className="font-bold text-foreground">{selectedPurchase.supplierName}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-amber-600" />
                <div>
                  <span className="text-muted-foreground block">Tanggal Transaksi:</span>
                  <span className="font-bold text-foreground">
                    {selectedPurchase.purchaseDateFormatted}
                  </span>
                </div>
              </div>
            </div>

            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30">
                    <TableHead className="text-xs">Nama Bahan</TableHead>
                    <TableHead className="text-xs text-right">Qty</TableHead>
                    <TableHead className="text-xs text-right">Harga Satuan</TableHead>
                    <TableHead className="text-xs text-right">Subtotal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedPurchase.items.map((it, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="text-xs font-medium">{it.ingredientName}</TableCell>
                      <TableCell className="text-xs text-right">
                        {it.quantity} {it.unitSymbol}
                      </TableCell>
                      <TableCell className="text-xs text-right">
                        {formatRupiah(it.unitPrice)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-semibold">
                        {formatRupiah(it.subtotal)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
              <span className="text-xs font-semibold text-foreground">Total Pengeluaran:</span>
              <span className="text-base font-bold text-amber-600">
                {formatRupiah(selectedPurchase.totalAmount)}
              </span>
            </div>

            {selectedPurchase.notes && (
              <p className="text-xs text-muted-foreground">
                <span className="font-medium">Catatan:</span> {selectedPurchase.notes}
              </p>
            )}

            <div className="flex justify-end pt-2">
              <Button onClick={() => setIsDetailOpen(false)}>Tutup</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Tambah Pembelian */}
      <Modal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="Catat Pembelian Bahan Baru"
        description="Stok bahan akan bertambah dan pengeluaran kas tercatat otomatis di database"
        maxWidth="2xl"
      >
        <form onSubmit={handleSavePurchase} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="add-inv">No. Invoice / PO *</Label>
              <Input
                id="add-inv"
                required
                placeholder="PO-20261105-001"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="add-date">Tanggal Beli</Label>
              <Input
                id="add-date"
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="add-sup">Supplier</Label>
              <select
                id="add-sup"
                className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                value={supplierId}
                onChange={(e) => setSupplierId(Number(e.target.value))}
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2 border-t pt-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">Daftar Bahan Dibeli</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddItemRow}
                className="h-7 text-xs gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Baris
              </Button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {formItems.map((row, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-center bg-muted/30 p-2 rounded-lg border"
                >
                  <div className="col-span-5">
                    <IngredientDatalistInput
                      id={`purchase-ing-${idx}`}
                      value={row.ingredientName}
                      onChange={(val) => handleItemChange(idx, "ingredientName", val)}
                      ingredients={ingredients}
                    />
                  </div>
                  <div className="col-span-2">
                    <Input
                      type="text"
                      inputMode="decimal"
                      className="h-8 text-xs"
                      placeholder="Qty"
                      value={row.quantity}
                      onChange={(e) => handleItemChange(idx, "quantity", e.target.value)}
                    />
                  </div>
                  <div className="col-span-3">
                    <Input
                      type="text"
                      inputMode="numeric"
                      className="h-8 text-xs"
                      placeholder="Harga Satuan"
                      value={row.unitPrice}
                      onChange={(e) => handleItemChange(idx, "unitPrice", e.target.value)}
                    />
                  </div>
                  <div className="col-span-2 flex items-center justify-end gap-1">
                    <span className="text-[11px] font-semibold truncate">
                      {formatRupiah(row.subtotal)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveItemRow(idx)}
                      className="text-rose-500 hover:text-rose-700 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="add-notes">Catatan Pembelian</Label>
            <Input
              id="add-notes"
              placeholder="Contoh: Restock rutin awal minggu..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
            <span className="text-xs font-semibold">Total Tagihan Pembelian:</span>
            <span className="text-lg font-bold text-amber-600">
              {formatRupiah(totalCalculatedAmount)}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsAddOpen(false)}
              disabled={isSubmitting}
            >
              Batal
            </Button>
            <Button
              type="submit"
              className="bg-amber-600 hover:bg-amber-700 text-white gap-2"
              disabled={isSubmitting}
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Simpan & Tambah Stok
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Edit Pembelian */}
      <Modal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        title="Edit Data Pembelian"
        description="Perubahan akan otomatis menyinkronkan stok bahan dan catatan kas"
        maxWidth="2xl"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit-inv">No. Invoice *</Label>
              <Input
                id="edit-inv"
                required
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-date">Tanggal Beli</Label>
              <Input
                id="edit-date"
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-sup">Supplier</Label>
              <select
                id="edit-sup"
                className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                value={supplierId}
                onChange={(e) => setSupplierId(Number(e.target.value))}
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2 border-t pt-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">Daftar Bahan Dibeli</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddItemRow}
                className="h-7 text-xs gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Baris
              </Button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {formItems.map((row, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-center bg-muted/30 p-2 rounded-lg border"
                >
                  <div className="col-span-5">
                    <IngredientDatalistInput
                      id={`purchase-ing-${idx}`}
                      value={row.ingredientName}
                      onChange={(val) => handleItemChange(idx, "ingredientName", val)}
                      ingredients={ingredients}
                    />
                  </div>
                  <div className="col-span-2">
                    <Input
                      type="text"
                      inputMode="decimal"
                      className="h-8 text-xs"
                      placeholder="Qty"
                      value={row.quantity}
                      onChange={(e) => handleItemChange(idx, "quantity", e.target.value)}
                    />
                  </div>
                  <div className="col-span-3">
                    <Input
                      type="text"
                      inputMode="numeric"
                      className="h-8 text-xs"
                      placeholder="Harga Satuan"
                      value={row.unitPrice}
                      onChange={(e) => handleItemChange(idx, "unitPrice", e.target.value)}
                    />
                  </div>
                  <div className="col-span-2 flex items-center justify-end gap-1">
                    <span className="text-[11px] font-semibold truncate">
                      {formatRupiah(row.subtotal)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveItemRow(idx)}
                      className="text-rose-500 hover:text-rose-700 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-notes">Catatan Pembelian</Label>
            <Input
              id="edit-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
            <span className="text-xs font-semibold">Total Tagihan Pembelian:</span>
            <span className="text-lg font-bold text-amber-600">
              {formatRupiah(totalCalculatedAmount)}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsEditOpen(false)}
              disabled={isSubmitting}
            >
              Batal
            </Button>
            <Button
              type="submit"
              className="bg-amber-600 hover:bg-amber-700 text-white gap-2"
              disabled={isSubmitting}
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Perbarui Pembelian
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Konfirmasi Hapus */}
      <Modal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title="Konfirmasi Batalkan Pembelian"
        description="Stok bahan yang sebelumnya bertambah akan dikurangi kembali dan transaksi pengeluaran di kas akan dihapus."
        maxWidth="sm"
      >
        <div className="py-2">
          <p className="text-sm font-semibold text-foreground font-mono">
            {selectedPurchase?.invoiceNumber}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {selectedPurchase?.supplierName} • {formatRupiah(selectedPurchase?.totalAmount || 0)}
          </p>
        </div>
        <div className="flex justify-end gap-2 pt-4 border-t">
          <Button
            variant="outline"
            onClick={() => setIsDeleteOpen(false)}
            disabled={isSubmitting}
          >
            Batal
          </Button>
          <Button
            variant="destructive"
            onClick={handleConfirmDelete}
            disabled={isSubmitting}
            className="gap-2"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Hapus Pembelian
          </Button>
        </div>
      </Modal>
    </>
  );
}
