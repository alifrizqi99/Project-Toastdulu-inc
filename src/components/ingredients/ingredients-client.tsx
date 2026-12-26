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
  AlertCircle,
  Layers,
  Eye,
  Edit2,
  Trash2,
  Loader2,
  Coins,
  Package,
} from "lucide-react";
import {
  IngredientView,
  CategoryView,
  UnitView,
  createIngredientAction,
  updateIngredientAction,
  deleteIngredientAction,
  createCategoryAction,
  createUnitAction,
} from "@/actions/ingredients";

interface IngredientsClientProps {
  initialIngredients: IngredientView[];
  initialCategories: CategoryView[];
  initialUnits: UnitView[];
}

interface CategoryAutocompleteProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  categories: CategoryView[];
}

function CategoryAutocomplete({
  id,
  value,
  onChange,
  categories,
}: CategoryAutocompleteProps) {
  const listId = `${id}-list`;
  const query = value.trim().toLowerCase();
  const matchingCategories = query
    ? categories.filter((cat) => cat.name.toLowerCase().includes(query))
    : [];

  return (
    <>
      <Input
        id={id}
        list={query ? listId : undefined}
        required
        placeholder="Contoh: Roti, Saus, Protein"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {query && matchingCategories.length > 0 && (
        <datalist id={listId}>
          {matchingCategories.map((cat) => (
            <option key={cat.id} value={cat.name} />
          ))}
        </datalist>
      )}
    </>
  );
}

export function IngredientsClient({
  initialIngredients,
  initialCategories,
  initialUnits,
}: IngredientsClientProps) {
  const { success, error } = useToast();

  const [ingredients, setIngredients] = useState<IngredientView[]>(initialIngredients);
  const [categories, setCategories] = useState<CategoryView[]>(initialCategories);
  const [units, setUnits] = useState<UnitView[]>(initialUnits);

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [stockFilter, setStockFilter] = useState<string>("ALL");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modals state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [selectedIngredient, setSelectedIngredient] = useState<IngredientView | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    categoryName: "",
    unitId: initialUnits[0]?.id || 0,
    currentStock: "",
    minStock: "5",
    pricePerUnit: "",
  });

  const sanitizeDecimalInput = (value: string) => {
    const cleaned = value.replace(/[^0-9.]/g, "");
    const parts = cleaned.split(".");
    return parts.length > 2 ? `${parts[0]}.${parts.slice(1).join("")}` : cleaned;
  };

  // Category & Unit new inputs
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newUnitName, setNewUnitName] = useState("");
  const [newUnitSymbol, setNewUnitSymbol] = useState("");

  const handleOpenAdd = () => {
    setFormData({
      name: "",
      categoryName: "",
      unitId: units[0]?.id || 0,
      currentStock: "",
      minStock: "5",
      pricePerUnit: "",
    });
    setIsAddOpen(true);
  };

  const handleOpenDetail = (item: IngredientView) => {
    setSelectedIngredient(item);
    setIsDetailOpen(true);
  };

  const handleOpenEdit = (item: IngredientView) => {
    setSelectedIngredient(item);
    setFormData({
      name: item.name,
      categoryName: item.categoryName,
      unitId: item.unitId,
      currentStock: String(item.currentStock),
      minStock: String(item.minStock),
      pricePerUnit: String(item.pricePerUnit),
    });
    setIsEditOpen(true);
  };

  const handleOpenDelete = (item: IngredientView) => {
    setSelectedIngredient(item);
    setIsDeleteOpen(true);
  };

  const syncCategoryState = (item: IngredientView) => {
    setCategories((prev) => {
      if (prev.some((c) => c.id === item.categoryId)) return prev;
      return [...prev, { id: item.categoryId, name: item.categoryName, description: "" }].sort(
        (a, b) => a.name.localeCompare(b.name)
      );
    });
  };

  const handleSaveAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      error("Gagal", "Nama bahan baku wajib diisi");
      return;
    }
    if (formData.categoryName.trim().length < 2 || !formData.unitId) {
      error("Gagal", "Kategori bahan (minimal 2 karakter) dan satuan wajib diisi");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createIngredientAction({
        name: formData.name,
        categoryName: formData.categoryName.trim(),
        unitId: Number(formData.unitId),
        currentStock: Number(formData.currentStock) || 0,
        minStock: Number(formData.minStock) || 0,
        pricePerUnit: Number(formData.pricePerUnit) || 0,
      });

      if (!res.success || !res.data) {
        error("Gagal", res.error || "Gagal menambahkan bahan baku");
        return;
      }

      syncCategoryState(res.data);
      setIngredients([...ingredients, res.data].sort((a, b) => a.name.localeCompare(b.name)));
      setIsAddOpen(false);
      success("Bahan Ditambahkan", `${res.data.name} berhasil disimpan ke database.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIngredient) return;
    if (!formData.name.trim()) {
      error("Gagal", "Nama bahan baku wajib diisi");
      return;
    }
    if (formData.categoryName.trim().length < 2 || !formData.unitId) {
      error("Gagal", "Kategori bahan (minimal 2 karakter) dan satuan wajib diisi");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await updateIngredientAction(selectedIngredient.id, {
        name: formData.name,
        categoryName: formData.categoryName.trim(),
        unitId: Number(formData.unitId),
        currentStock: Number(formData.currentStock) || 0,
        minStock: Number(formData.minStock) || 0,
        pricePerUnit: Number(formData.pricePerUnit) || 0,
      });

      if (!res.success || !res.data) {
        error("Gagal", res.error || "Gagal memperbarui bahan baku");
        return;
      }

      const updatedItem = res.data;
      syncCategoryState(updatedItem);
      setIngredients((prev) =>
        prev.map((i) => (i.id === selectedIngredient.id ? updatedItem : i))
      );
      setIsEditOpen(false);
      success("Bahan Diperbarui", `Data ${updatedItem.name} berhasil diperbarui.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedIngredient) return;
    setIsSubmitting(true);
    try {
      const res = await deleteIngredientAction(selectedIngredient.id);
      if (!res.success) {
        error("Gagal Menghapus", res.error || "Tidak dapat menghapus bahan");
        setIsDeleteOpen(false);
        return;
      }

      setIngredients((prev) => prev.filter((i) => i.id !== selectedIngredient.id));
      setIsDeleteOpen(false);
      success("Bahan Dihapus", `${selectedIngredient.name} berhasil dihapus.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) return;
    setIsSubmitting(true);
    try {
      const res = await createCategoryAction(newCategoryName);
      if (!res.success || !res.data) {
        error("Gagal", res.error || "Gagal menambahkan kategori");
        return;
      }
      setCategories([...categories, res.data]);
      setNewCategoryName("");
      success("Kategori Ditambahkan", `Kategori "${res.data.name}" siap digunakan.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddUnit = async () => {
    if (!newUnitName.trim() || !newUnitSymbol.trim()) {
      error("Gagal", "Nama dan simbol satuan wajib diisi");
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await createUnitAction(newUnitName, newUnitSymbol);
      if (!res.success || !res.data) {
        error("Gagal", res.error || "Gagal menambahkan satuan");
        return;
      }
      setUnits([...units, res.data]);
      setNewUnitName("");
      setNewUnitSymbol("");
      success("Satuan Ditambahkan", `Satuan "${res.data.name}" siap digunakan.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalInventoryValue = ingredients.reduce(
    (sum, item) => sum + item.currentStock * item.pricePerUnit,
    0
  );
  const lowStockCount = ingredients.filter((i) => i.currentStock <= i.minStock).length;

  const filteredIngredients = ingredients.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.categoryName.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory =
      categoryFilter === "ALL" || String(item.categoryId) === categoryFilter;

    const matchesStock =
      stockFilter === "ALL" ||
      (stockFilter === "LOW" && item.currentStock <= item.minStock) ||
      (stockFilter === "SAFE" && item.currentStock > item.minStock);

    return matchesSearch && matchesCategory && matchesStock;
  });

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, categoryFilter, stockFilter]);

  const totalPages = Math.ceil(filteredIngredients.length / ITEMS_PER_PAGE) || 1;
  const paginatedIngredients = filteredIngredients.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <>
      <Header
        title="Bahan Baku & Persediaan"
        subtitle="Kelola data bahan baku, kategori, satuan, dan pantau stok minimum"
      />
      <div className="p-6 space-y-6 w-full">
        {/* Mini Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="border shadow-sm">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Total Jenis Bahan</p>
                <p className="text-xl font-bold text-foreground mt-0.5">
                  {ingredients.length} Item
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/40">
                <Package className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>
          <Card className="border shadow-sm">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Total Nilai Persediaan</p>
                <p className="text-xl font-bold text-emerald-600 mt-0.5">
                  {formatRupiah(totalInventoryValue)}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40">
                <Coins className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>
          <Card className="border shadow-sm">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Stok Perlu Restock</p>
                <p className="text-xl font-bold text-amber-600 mt-0.5">
                  {lowStockCount} Bahan
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/40">
                <AlertCircle className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
            <div className="relative flex-1 max-w-xs">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
              <Input
                placeholder="Cari nama bahan / kategori..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-xs shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="ALL">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value)}
              className="flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-xs shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="ALL">Semua Status Stok</option>
              <option value="LOW">Stok Menipis</option>
              <option value="SAFE">Stok Aman</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => setIsCategoryModalOpen(true)}
              className="gap-2"
            >
              <Layers className="w-4 h-4" />
              Kategori & Satuan
            </Button>
            <Button
              onClick={handleOpenAdd}
              className="gap-2 bg-amber-600 hover:bg-amber-700 text-white shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Tambah Bahan
            </Button>
          </div>
        </div>

        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">No</TableHead>
                  <TableHead>Nama Bahan</TableHead>
                  <TableHead>Kategori</TableHead>
                  <TableHead>Satuan</TableHead>
                  <TableHead>Stok Saat Ini</TableHead>
                  <TableHead>Batas Minimum</TableHead>
                  <TableHead>Harga Satuan</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredIngredients.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                      Tidak ada data bahan yang sesuai.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedIngredients.map((item, idx) => {
                    const isLow = item.currentStock <= item.minStock;
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium text-muted-foreground">
                          {(currentPage - 1) * ITEMS_PER_PAGE + idx + 1}
                        </TableCell>
                        <TableCell className="font-semibold text-foreground">
                          {item.name}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{item.categoryName}</Badge>
                        </TableCell>
                        <TableCell>{item.unitName}</TableCell>
                        <TableCell className="font-bold">
                          <span className={isLow ? "text-rose-600" : "text-foreground"}>
                            {item.currentStock} {item.unitSymbol}
                          </span>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {item.minStock} {item.unitSymbol}
                        </TableCell>
                        <TableCell>{formatRupiah(item.pricePerUnit)}</TableCell>
                        <TableCell>
                          {isLow ? (
                            <Badge variant="destructive" className="gap-1 text-[11px]">
                              <AlertCircle className="w-3 h-3" />
                              Stok Menipis
                            </Badge>
                          ) : (
                            <Badge variant="success" className="text-[11px]">
                              Aman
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
                              title="Lihat Detail Bahan"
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
                              title="Edit Bahan"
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
                              title="Hapus Bahan"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Hapus
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              totalItems={filteredIngredients.length}
              itemsPerPage={ITEMS_PER_PAGE}
            />
          </CardContent>
        </Card>
      </div>

      {/* Modal Detail Bahan */}
      <Modal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        title="Detail Bahan Baku"
        description="Informasi stok, kategori, dan nilai valuasi aset bahan"
        maxWidth="md"
      >
        {selectedIngredient && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between">
              <div>
                <h4 className="font-bold text-base text-foreground">
                  {selectedIngredient.name}
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Kategori: {selectedIngredient.categoryName}
                </p>
              </div>
              <Badge
                variant={
                  selectedIngredient.currentStock <= selectedIngredient.minStock
                    ? "destructive"
                    : "success"
                }
                className="text-xs px-2.5 py-1"
              >
                {selectedIngredient.currentStock <= selectedIngredient.minStock
                  ? "Stok Menipis"
                  : "Stok Aman"}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-muted/40 rounded-lg">
                <span className="text-muted-foreground block">Stok Saat Ini:</span>
                <span className="font-bold text-sm text-foreground">
                  {selectedIngredient.currentStock} {selectedIngredient.unitSymbol}
                </span>
              </div>
              <div className="p-3 bg-muted/40 rounded-lg">
                <span className="text-muted-foreground block">Batas Minimum:</span>
                <span className="font-bold text-sm text-foreground">
                  {selectedIngredient.minStock} {selectedIngredient.unitSymbol}
                </span>
              </div>
              <div className="p-3 bg-muted/40 rounded-lg">
                <span className="text-muted-foreground block">Harga per Satuan:</span>
                <span className="font-bold text-sm text-foreground">
                  {formatRupiah(selectedIngredient.pricePerUnit)}
                </span>
              </div>
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg">
                <span className="text-emerald-700 dark:text-emerald-300 block font-medium">
                  Total Valuasi Stok:
                </span>
                <span className="font-bold text-sm text-emerald-600">
                  {formatRupiah(
                    selectedIngredient.currentStock * selectedIngredient.pricePerUnit
                  )}
                </span>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button onClick={() => setIsDetailOpen(false)}>Tutup</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Tambah Bahan */}
      <Modal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="Tambah Bahan Baku Baru"
        description="Masukkan rincian bahan baku ke dalam sistem inventaris"
        maxWidth="lg"
      >
        <form onSubmit={handleSaveAdd} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="add-ing-name">Nama Bahan Baku *</Label>
            <Input
              id="add-ing-name"
              required
              placeholder="Contoh: Roti Tawar Gandum"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="add-ing-category">Kategori Bahan *</Label>
              <CategoryAutocomplete
                id="add-ing-category"
                value={formData.categoryName}
                onChange={(categoryName) =>
                  setFormData({ ...formData, categoryName })
                }
                categories={categories}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="add-ing-unit">Satuan Ukuran</Label>
              <select
                id="add-ing-unit"
                className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                value={formData.unitId}
                onChange={(e) =>
                  setFormData({ ...formData, unitId: Number(e.target.value) })
                }
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="add-ing-stock">Stok Awal</Label>
              <Input
                id="add-ing-stock"
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={formData.currentStock}
                onChange={(e) =>
                  setFormData({ ...formData, currentStock: sanitizeDecimalInput(e.target.value) })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="add-ing-min">Batas Minimum</Label>
              <Input
                id="add-ing-min"
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={formData.minStock}
                onChange={(e) =>
                  setFormData({ ...formData, minStock: sanitizeDecimalInput(e.target.value) })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="add-ing-price">Harga per Satuan (Rp)</Label>
              <Input
                id="add-ing-price"
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={formData.pricePerUnit}
                onChange={(e) =>
                  setFormData({ ...formData, pricePerUnit: sanitizeDecimalInput(e.target.value) })
                }
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t">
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
              Simpan Bahan
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Edit Bahan */}
      <Modal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        title="Edit Data Bahan Baku"
        description="Perbarui rincian informasi, stok, atau harga bahan"
        maxWidth="lg"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="edit-ing-name">Nama Bahan Baku *</Label>
            <Input
              id="edit-ing-name"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-ing-category">Kategori Bahan *</Label>
              <CategoryAutocomplete
                id="edit-ing-category"
                value={formData.categoryName}
                onChange={(categoryName) =>
                  setFormData({ ...formData, categoryName })
                }
                categories={categories}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-ing-unit">Satuan Ukuran</Label>
              <select
                id="edit-ing-unit"
                className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                value={formData.unitId}
                onChange={(e) =>
                  setFormData({ ...formData, unitId: Number(e.target.value) })
                }
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-ing-stock">Stok Saat Ini</Label>
              <Input
                id="edit-ing-stock"
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={formData.currentStock}
                onChange={(e) =>
                  setFormData({ ...formData, currentStock: sanitizeDecimalInput(e.target.value) })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-ing-min">Batas Minimum</Label>
              <Input
                id="edit-ing-min"
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={formData.minStock}
                onChange={(e) =>
                  setFormData({ ...formData, minStock: sanitizeDecimalInput(e.target.value) })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-ing-price">Harga per Satuan (Rp)</Label>
              <Input
                id="edit-ing-price"
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={formData.pricePerUnit}
                onChange={(e) =>
                  setFormData({ ...formData, pricePerUnit: sanitizeDecimalInput(e.target.value) })
                }
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t">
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
              Perbarui Bahan
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Kategori & Satuan */}
      <Modal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        title="Manajemen Kategori & Satuan"
        description="Kelola daftar kategori bahan baku dan satuan pengukuran di database"
        maxWidth="lg"
      >
        <div className="space-y-6">
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground">Kategori Bahan</h4>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <Badge key={cat.id} variant="secondary" className="text-xs">
                  {cat.name}
                </Badge>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="Nama kategori baru..."
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                className="h-9"
              />
              <Button
                type="button"
                onClick={handleAddCategory}
                disabled={isSubmitting}
                className="bg-amber-600 hover:bg-amber-700 text-white shrink-0"
              >
                Tambah
              </Button>
            </div>
          </div>

          <div className="border-t pt-4 space-y-3">
            <h4 className="text-sm font-semibold text-foreground">Satuan Pengukuran</h4>
            <div className="flex flex-wrap gap-1.5">
              {units.map((u) => (
                <Badge key={u.id} variant="outline" className="text-xs">
                  {u.name} ({u.symbol})
                </Badge>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="Nama satuan (e.g. Box)"
                value={newUnitName}
                onChange={(e) => setNewUnitName(e.target.value)}
                className="h-9"
              />
              <Input
                placeholder="Simbol (e.g. box)"
                value={newUnitSymbol}
                onChange={(e) => setNewUnitSymbol(e.target.value)}
                className="h-9 w-36"
              />
              <Button
                type="button"
                onClick={handleAddUnit}
                disabled={isSubmitting}
                className="bg-amber-600 hover:bg-amber-700 text-white shrink-0"
              >
                Tambah
              </Button>
            </div>
          </div>

          <div className="flex justify-end pt-2 border-t">
            <Button variant="outline" onClick={() => setIsCategoryModalOpen(false)}>
              Tutup
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal Konfirmasi Hapus */}
      <Modal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title="Konfirmasi Hapus Bahan"
        description="Apakah Anda yakin ingin menghapus bahan baku ini dari sistem?"
        maxWidth="sm"
      >
        <div className="py-2">
          <p className="text-sm font-semibold text-foreground">
            {selectedIngredient?.name}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Stok saat ini: {selectedIngredient?.currentStock}{" "}
            {selectedIngredient?.unitSymbol}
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
            Hapus Bahan
          </Button>
        </div>
      </Modal>
    </>
  );
}
