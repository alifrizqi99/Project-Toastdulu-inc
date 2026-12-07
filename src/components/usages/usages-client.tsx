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
import {
  Plus,
  Search,
  CookingPot,
  Eye,
  Edit2,
  Trash2,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import {
  UsageView,
  UsageOptionIngredient,
  createUsageAction,
  updateUsageAction,
  deleteUsageAction,
} from "@/actions/usages";

interface FormUsageRow {
  ingredientId: number;
  ingredientName: string;
  quantity: string;
  unitSymbol: string;
}

const sanitizeDecimalInput = (value: string) => {
  const cleaned = value.replace(/[^0-9.]/g, "");
  const parts = cleaned.split(".");
  return parts.length > 2 ? `${parts[0]}.${parts.slice(1).join("")}` : cleaned;
};

interface UsagesClientProps {
  initialUsages: UsageView[];
  ingredients: UsageOptionIngredient[];
}

export function UsagesClient({ initialUsages, ingredients }: UsagesClientProps) {
  const { success, error, warning } = useToast();

  const [usages, setUsages] = useState<UsageView[]>(initialUsages);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modals state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedUsage, setSelectedUsage] = useState<UsageView | null>(null);

  // Form state
  const [usageNumber, setUsageNumber] = useState("");
  const [usageDate, setUsageDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [formItems, setFormItems] = useState<FormUsageRow[]>([]);

  const buildDefaultItem = (): FormUsageRow => {
    const first = ingredients[0];
    if (!first) {
      return { ingredientId: 0, ingredientName: "", quantity: "1", unitSymbol: "pcs" };
    }
    return {
      ingredientId: first.id,
      ingredientName: first.name,
      quantity: "1",
      unitSymbol: first.unitSymbol,
    };
  };

  const handleOpenAdd = () => {
    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const randomSuffix = String(Math.floor(10 + Math.random() * 90));
    setUsageNumber(`USE-${todayStr}-${randomSuffix}`);
    setUsageDate(new Date().toISOString().slice(0, 10));
    setNotes("");
    setFormItems([buildDefaultItem()]);
    setIsAddOpen(true);
  };

  const handleOpenDetail = (u: UsageView) => {
    setSelectedUsage(u);
    setIsDetailOpen(true);
  };

  const handleOpenEdit = (u: UsageView) => {
    setSelectedUsage(u);
    setUsageNumber(u.usageNumber);
    setUsageDate(u.usageDate);
    setNotes(u.notes);
    setFormItems(
      u.items.map((it) => ({
        ingredientId: it.ingredientId,
        ingredientName: it.ingredientName,
        quantity: String(it.quantity),
        unitSymbol: it.unitSymbol,
      }))
    );
    setIsEditOpen(true);
  };

  const handleOpenDelete = (u: UsageView) => {
    setSelectedUsage(u);
    setIsDeleteOpen(true);
  };

  const handleAddItemRow = () => {
    setFormItems([...formItems, buildDefaultItem()]);
  };

  const handleRemoveItemRow = (index: number) => {
    if (formItems.length === 1) {
      error("Perhatian", "Minimal harus ada 1 bahan yang dipakai");
      return;
    }
    setFormItems(formItems.filter((_, i) => i !== index));
  };

  const handleItemChange = (
    index: number,
    field: "ingredientId" | "quantity",
    value: string
  ) => {
    const updated = [...formItems];
    const item = { ...updated[index] };

    if (field === "ingredientId") {
      const id = Number(value);
      const matched = ingredients.find((ing) => ing.id === id);
      if (matched) {
        item.ingredientId = matched.id;
        item.ingredientName = matched.name;
        item.unitSymbol = matched.unitSymbol;
      }
    } else if (field === "quantity") {
      item.quantity = sanitizeDecimalInput(value);
    }

    updated[index] = item;
    setFormItems(updated);
  };

  const handleSaveUsage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usageNumber.trim()) {
      error("Gagal", "Kode pemakaian wajib diisi");
      return;
    }
    if (formItems.some((i) => !i.ingredientId || (parseFloat(i.quantity) || 0) <= 0)) {
      error("Gagal", "Pastikan bahan dipilih dan jumlah pemakaian > 0");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createUsageAction({
        usageNumber,
        usageDate,
        notes,
        items: formItems.map((i) => ({
          ingredientId: i.ingredientId,
          quantity: parseFloat(i.quantity) || 0,
        })),
      });

      if (!res.success || !res.data) {
        error("Stok Tidak Mencukupi / Gagal", res.error || "Gagal mencatat pemakaian");
        return;
      }

      setUsages([res.data, ...usages]);
      setIsAddOpen(false);
      success(
        "Pemakaian Dicatat",
        `Log ${res.data.usageNumber} tersimpan dan stok bahan telah dikurangi otomatis.`
      );

      if (res.lowStockWarnings && res.lowStockWarnings.length > 0) {
        warning(
          "Peringatan Stok Minimum!",
          `Bahan berikut menipis: ${res.lowStockWarnings.join(", ")}`
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUsage) return;
    if (formItems.some((i) => !i.ingredientId || (parseFloat(i.quantity) || 0) <= 0)) {
      error("Gagal", "Pastikan bahan dipilih dan jumlah pemakaian > 0");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await updateUsageAction(selectedUsage.id, {
        usageNumber,
        usageDate,
        notes,
        items: formItems.map((i) => ({
          ingredientId: i.ingredientId,
          quantity: parseFloat(i.quantity) || 0,
        })),
      });

      if (!res.success || !res.data) {
        error("Gagal Memperbarui", res.error || "Terjadi kesalahan");
        return;
      }

      const updatedItem = res.data;
      setUsages((prev) =>
        prev.map((u) => (u.id === selectedUsage.id ? updatedItem : u))
      );
      setIsEditOpen(false);
      success("Pemakaian Diperbarui", `Data ${updatedItem.usageNumber} & stok telah disinkronkan.`);

      if (res.lowStockWarnings && res.lowStockWarnings.length > 0) {
        warning(
          "Peringatan Stok Minimum!",
          `Bahan menipis: ${res.lowStockWarnings.join(", ")}`
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedUsage) return;
    setIsSubmitting(true);
    try {
      const res = await deleteUsageAction(selectedUsage.id);
      if (!res.success) {
        error("Gagal Menghapus", res.error || "Tidak dapat menghapus pemakaian");
        setIsDeleteOpen(false);
        return;
      }

      setUsages((prev) => prev.filter((u) => u.id !== selectedUsage.id));
      setIsDeleteOpen(false);
      success(
        "Pemakaian Dibatalkan",
        `Log ${selectedUsage.usageNumber} dihapus dan stok bahan telah dikembalikan.`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredUsages = usages.filter(
    (u) =>
      u.usageNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.notes.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.operator.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const totalPages = Math.ceil(filteredUsages.length / ITEMS_PER_PAGE) || 1;
  const paginatedUsages = filteredUsages.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <>
      <Header
        title="Pemakaian Bahan Baku"
        subtitle="Catat penggunaan bahan harian untuk produksi menu & kurangi stok otomatis"
      />
      <div className="p-6 space-y-6 w-full">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
            <Input
              placeholder="Cari kode pemakaian / catatan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9"
            />
          </div>
          <Button
            onClick={handleOpenAdd}
            disabled={ingredients.length === 0}
            className="gap-2 bg-amber-600 hover:bg-amber-700 text-white shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Catat Pemakaian Bahan
          </Button>
        </div>

        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">No</TableHead>
                  <TableHead>Kode Pemakaian</TableHead>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Bahan Dipakai</TableHead>
                  <TableHead>Operator</TableHead>
                  <TableHead>Keterangan</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsages.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      Tidak ada catatan pemakaian bahan yang sesuai.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedUsages.map((item, idx) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium text-muted-foreground">
                        {(currentPage - 1) * ITEMS_PER_PAGE + idx + 1}
                      </TableCell>
                      <TableCell className="font-semibold font-mono text-foreground">
                        {item.usageNumber}
                      </TableCell>
                      <TableCell className="text-sm">{item.usageDateFormatted}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-medium">
                          {item.totalItems} Jenis Bahan
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {item.operator}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                        {item.notes || "-"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenDetail(item)}
                            className="h-8 px-2.5 text-xs gap-1 border-orange-200 text-orange-600 hover:bg-amber-600 hover:text-white hover:border-amber-600 active:bg-amber-700 transition-colors"
                            title="Lihat Detail Pemakaian"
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
                            title="Edit Pemakaian"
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
                            title="Hapus Log"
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
              totalItems={filteredUsages.length}
              itemsPerPage={ITEMS_PER_PAGE}
            />
          </CardContent>
        </Card>
      </div>

      {/* Modal Detail Pemakaian */}
      <Modal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        title={`Detail Pemakaian ${selectedUsage?.usageNumber}`}
        description="Rincian jumlah bahan yang digunakan dalam operasional produksi"
        maxWidth="md"
      >
        {selectedUsage && (
          <div className="space-y-4">
            <div className="p-3 bg-muted/40 rounded-lg text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tanggal:</span>
                <span className="font-semibold text-foreground">
                  {selectedUsage.usageDateFormatted}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Operator:</span>
                <span className="font-semibold text-foreground">{selectedUsage.operator}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Keterangan:</span>
                <span className="font-semibold text-foreground">{selectedUsage.notes || "-"}</span>
              </div>
            </div>

            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30">
                    <TableHead className="text-xs">Nama Bahan</TableHead>
                    <TableHead className="text-xs text-right">Jumlah Dipakai</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedUsage.items.map((it, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="text-xs font-medium">{it.ingredientName}</TableCell>
                      <TableCell className="text-xs text-right font-semibold text-rose-600">
                        -{it.quantity} {it.unitSymbol}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex justify-end pt-2">
              <Button onClick={() => setIsDetailOpen(false)}>Tutup</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Tambah Pemakaian */}
      <Modal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="Catat Pemakaian Bahan Baru"
        description="Sistem memvalidasi kecukupan stok agar tidak menjadi negatif"
        maxWidth="xl"
      >
        <form onSubmit={handleSaveUsage} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="add-use-code">Kode Pemakaian *</Label>
              <Input
                id="add-use-code"
                required
                placeholder="USE-20261105-01"
                value={usageNumber}
                onChange={(e) => setUsageNumber(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="add-use-date">Tanggal Pemakaian</Label>
              <Input
                id="add-use-date"
                type="date"
                value={usageDate}
                onChange={(e) => setUsageDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2 border-t pt-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">Bahan yang Digunakan</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddItemRow}
                className="h-7 text-xs gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Bahan
              </Button>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {formItems.map((row, idx) => {
                const ingInfo = ingredients.find((i) => i.id === row.ingredientId);
                const isOver = ingInfo ? (parseFloat(row.quantity) || 0) > ingInfo.currentStock : false;
                return (
                  <div
                    key={idx}
                    className={`grid grid-cols-12 gap-2 items-center p-2 rounded-lg border ${
                      isOver ? "bg-rose-50 border-rose-300 dark:bg-rose-950/30" : "bg-muted/30"
                    }`}
                  >
                    <div className="col-span-7">
                      <select
                        className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
                        value={row.ingredientId}
                        onChange={(e) => handleItemChange(idx, "ingredientId", e.target.value)}
                      >
                        {ingredients.map((ing) => (
                          <option key={ing.id} value={ing.id}>
                            {ing.name} (Tersedia: {ing.currentStock} {ing.unitSymbol})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-3">
                      <Input
                        type="text"
                        inputMode="decimal"
                        className="h-8 text-xs"
                        placeholder="Qty"
                        value={row.quantity}
                        onChange={(e) => handleItemChange(idx, "quantity", e.target.value)}
                      />
                    </div>
                    <div className="col-span-2 flex items-center justify-between pl-1">
                      <span className="text-[11px] text-muted-foreground">{row.unitSymbol}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveItemRow(idx)}
                        className="text-rose-500 hover:text-rose-700 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {isOver && (
                      <div className="col-span-12 flex items-center gap-1 text-[11px] text-rose-600 font-medium">
                        <AlertTriangle className="w-3 h-3" />
                        Melebihi stok tersedia ({ingInfo?.currentStock} {ingInfo?.unitSymbol})!
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="add-use-notes">Keterangan Produksi</Label>
            <Input
              id="add-use-notes"
              placeholder="Contoh: Produksi 50 porsi sandwich shift pagi..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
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
              <CookingPot className="w-4 h-4" />
              Simpan & Kurangi Stok
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Edit Pemakaian */}
      <Modal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        title="Edit Data Pemakaian Bahan"
        description="Perubahan akan otomatis menyesuaikan sisa stok di database"
        maxWidth="xl"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit-use-code">Kode Pemakaian *</Label>
              <Input
                id="edit-use-code"
                required
                value={usageNumber}
                onChange={(e) => setUsageNumber(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-use-date">Tanggal Pemakaian</Label>
              <Input
                id="edit-use-date"
                type="date"
                value={usageDate}
                onChange={(e) => setUsageDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2 border-t pt-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">Bahan yang Digunakan</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddItemRow}
                className="h-7 text-xs gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Bahan
              </Button>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {formItems.map((row, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-center bg-muted/30 p-2 rounded-lg border"
                >
                  <div className="col-span-7">
                    <select
                      className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
                      value={row.ingredientId}
                      onChange={(e) => handleItemChange(idx, "ingredientId", e.target.value)}
                    >
                      {ingredients.map((ing) => (
                        <option key={ing.id} value={ing.id}>
                          {ing.name} ({ing.unitSymbol})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-3">
                    <Input
                      type="text"
                      inputMode="decimal"
                      className="h-8 text-xs"
                      placeholder="Qty"
                      value={row.quantity}
                      onChange={(e) => handleItemChange(idx, "quantity", e.target.value)}
                    />
                  </div>
                  <div className="col-span-2 flex items-center justify-between pl-1">
                    <span className="text-[11px] text-muted-foreground">{row.unitSymbol}</span>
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
            <Label htmlFor="edit-use-notes">Keterangan Produksi</Label>
            <Input
              id="edit-use-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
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
              Perbarui Pemakaian
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Konfirmasi Hapus */}
      <Modal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title="Konfirmasi Batalkan Pemakaian"
        description="Stok bahan yang sebelumnya terpakai akan dikembalikan ke persediaan."
        maxWidth="sm"
      >
        <div className="py-2">
          <p className="text-sm font-semibold text-foreground font-mono">
            {selectedUsage?.usageNumber}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {selectedUsage?.notes || "-"}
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
            Hapus Log
          </Button>
        </div>
      </Modal>
    </>
  );
}
