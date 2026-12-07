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
  Star,
  Phone,
  Mail,
  MapPin,
  Eye,
  Edit2,
  Trash2,
  Package,
  Loader2,
} from "lucide-react";
import {
  SupplierView,
  createSupplierAction,
  updateSupplierAction,
  deleteSupplierAction,
} from "@/actions/suppliers";

interface SuppliersClientProps {
  initialSuppliers: SupplierView[];
}

export function SuppliersClient({ initialSuppliers }: SuppliersClientProps) {
  const { success, error } = useToast();

  const [suppliers, setSuppliers] = useState<SupplierView[]>(initialSuppliers);
  const [searchQuery, setSearchQuery] = useState("");
  const [ratingFilter, setRatingFilter] = useState<string>("ALL");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modals state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<SupplierView | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
    rating: 5.0,
    notes: "",
  });

  const handleOpenAdd = () => {
    setFormData({
      name: "",
      phone: "",
      email: "",
      address: "",
      rating: 5.0,
      notes: "",
    });
    setIsAddOpen(true);
  };

  const handleOpenDetail = (sup: SupplierView) => {
    setSelectedSupplier(sup);
    setIsDetailOpen(true);
  };

  const handleOpenEdit = (sup: SupplierView) => {
    setSelectedSupplier(sup);
    setFormData({
      name: sup.name,
      phone: sup.phone,
      email: sup.email,
      address: sup.address,
      rating: sup.rating,
      notes: sup.notes,
    });
    setIsEditOpen(true);
  };

  const handleOpenDelete = (sup: SupplierView) => {
    setSelectedSupplier(sup);
    setIsDeleteOpen(true);
  };

  const handleSaveAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      error("Gagal", "Nama supplier wajib diisi");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createSupplierAction({
        name: formData.name,
        phone: formData.phone,
        email: formData.email,
        address: formData.address,
        rating: Number(formData.rating) || 5.0,
        notes: formData.notes,
      });

      if (!res.success || !res.data) {
        error("Gagal", res.error || "Gagal menambahkan supplier");
        return;
      }

      setSuppliers([res.data, ...suppliers]);
      setIsAddOpen(false);
      success("Berhasil Menambahkan", `Supplier ${res.data.name} berhasil disimpan ke database.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSupplier) return;
    if (!formData.name.trim()) {
      error("Gagal", "Nama supplier wajib diisi");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await updateSupplierAction(selectedSupplier.id, {
        name: formData.name,
        phone: formData.phone,
        email: formData.email,
        address: formData.address,
        rating: Number(formData.rating) || 5.0,
        notes: formData.notes,
      });

      if (!res.success || !res.data) {
        error("Gagal", res.error || "Gagal memperbarui data supplier");
        return;
      }

      const updatedItem = res.data;
      setSuppliers((prev) =>
        prev.map((s) => (s.id === selectedSupplier.id ? updatedItem : s))
      );
      setIsEditOpen(false);
      success("Berhasil Diperbarui", `Data ${updatedItem.name} berhasil diperbarui.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedSupplier) return;
    setIsSubmitting(true);
    try {
      const res = await deleteSupplierAction(selectedSupplier.id);
      if (!res.success) {
        error("Gagal Menghapus", res.error || "Tidak dapat menghapus supplier");
        setIsDeleteOpen(false);
        return;
      }

      setSuppliers((prev) => prev.filter((s) => s.id !== selectedSupplier.id));
      setIsDeleteOpen(false);
      success("Berhasil Dihapus", `Supplier ${selectedSupplier.name} telah dihapus.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredSuppliers = suppliers.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.phone.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.items.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesRating =
      ratingFilter === "ALL" ||
      (ratingFilter === "EXCELLENT" && s.rating >= 4.5) ||
      (ratingFilter === "GOOD" && s.rating >= 4.0 && s.rating < 4.5) ||
      (ratingFilter === "STANDARD" && s.rating < 4.0);

    return matchesSearch && matchesRating;
  });

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, ratingFilter]);

  const totalPages = Math.ceil(filteredSuppliers.length / ITEMS_PER_PAGE) || 1;
  const paginatedSuppliers = filteredSuppliers.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <>
      <Header
        title="Manajemen Supplier"
        subtitle="Kelola data mitra penyedia bahan baku dan pantau tingkat keandalan supplier"
      />
      <div className="p-6 space-y-6 w-full">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
              <Input
                placeholder="Cari nama supplier / kontak..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9"
              />
            </div>
            <select
              value={ratingFilter}
              onChange={(e) => setRatingFilter(e.target.value)}
              className="flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-xs shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="ALL">Semua Rating Keandalan</option>
              <option value="EXCELLENT">Sangat Baik (≥ 4.5)</option>
              <option value="GOOD">Baik (4.0 - 4.4)</option>
              <option value="STANDARD">Perlu Evaluasi (&lt; 4.0)</option>
            </select>
          </div>
          <Button
            onClick={handleOpenAdd}
            className="gap-2 bg-amber-600 hover:bg-amber-700 text-white shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Tambah Supplier
          </Button>
        </div>

        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">No</TableHead>
                  <TableHead>Nama Supplier</TableHead>
                  <TableHead>Kontak & Alamat</TableHead>
                  <TableHead>Bahan / Keterangan</TableHead>
                  <TableHead>Rating Keandalan</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredSuppliers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      Tidak ada data supplier yang cocok.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedSuppliers.map((supplier, idx) => (
                    <TableRow key={supplier.id}>
                      <TableCell className="font-medium text-muted-foreground">
                        {(currentPage - 1) * ITEMS_PER_PAGE + idx + 1}
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold text-foreground">
                          {supplier.name}
                        </div>
                        <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                          <Mail className="w-3 h-3" /> {supplier.email || "-"}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-xs flex items-center gap-1 text-foreground">
                          <Phone className="w-3 h-3 text-muted-foreground" />
                          {supplier.phone || "-"}
                        </div>
                        <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3" /> {supplier.address || "-"}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-muted-foreground line-clamp-2 max-w-xs">
                          {supplier.items}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="gap-1 font-semibold">
                          <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                          {supplier.rating.toFixed(1)} / 5.0
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenDetail(supplier)}
                            className="h-8 px-2.5 text-xs gap-1 border-orange-200 text-orange-600 hover:bg-amber-600 hover:text-white hover:border-amber-600 active:bg-amber-700 transition-colors"
                            title="Lihat Detail Supplier"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Detail
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenEdit(supplier)}
                            className="h-8 px-2.5 text-xs gap-1 border-amber-200 text-amber-600 hover:bg-amber-600 hover:text-white hover:border-amber-600 active:bg-amber-700 transition-colors"
                            title="Edit Data Supplier"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenDelete(supplier)}
                            className="h-8 px-2.5 text-xs gap-1 border-rose-200 text-rose-600 hover:bg-amber-600 hover:text-white hover:border-amber-600 active:bg-amber-700 transition-colors"
                            title="Hapus Supplier"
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
              totalItems={filteredSuppliers.length}
              itemsPerPage={ITEMS_PER_PAGE}
            />
          </CardContent>
        </Card>
      </div>

      {/* Modal Detail Supplier */}
      <Modal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        title="Detail Mitra Supplier"
        description="Profil lengkap penyedia bahan baku dan catatan keandalan"
        maxWidth="md"
      >
        {selectedSupplier && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between">
              <div>
                <h4 className="font-bold text-base text-foreground">
                  {selectedSupplier.name}
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  ID Mitra: SUP-{String(selectedSupplier.id).padStart(3, "0")} • {selectedSupplier.purchaseCount} Transaksi Pembelian
                </p>
              </div>
              <Badge variant="secondary" className="gap-1 font-bold text-sm px-3 py-1 bg-background">
                <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                {selectedSupplier.rating.toFixed(1)} / 5.0
              </Badge>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-start gap-2 p-2.5 bg-muted/40 rounded-lg">
                <Phone className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                <div>
                  <span className="font-medium text-muted-foreground">Telepon / WhatsApp:</span>
                  <p className="font-semibold text-foreground">{selectedSupplier.phone || "-"}</p>
                </div>
              </div>

              <div className="flex items-start gap-2 p-2.5 bg-muted/40 rounded-lg">
                <Mail className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                <div>
                  <span className="font-medium text-muted-foreground">Email Resmi:</span>
                  <p className="font-semibold text-foreground">{selectedSupplier.email || "-"}</p>
                </div>
              </div>

              <div className="flex items-start gap-2 p-2.5 bg-muted/40 rounded-lg">
                <MapPin className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                <div>
                  <span className="font-medium text-muted-foreground">Alamat Gudang / Kantor:</span>
                  <p className="font-semibold text-foreground">{selectedSupplier.address || "-"}</p>
                </div>
              </div>

              <div className="flex items-start gap-2 p-2.5 bg-muted/40 rounded-lg">
                <Package className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                <div>
                  <span className="font-medium text-muted-foreground">Bahan Yang Dipasok:</span>
                  <p className="font-semibold text-foreground">{selectedSupplier.items || "-"}</p>
                </div>
              </div>

              {selectedSupplier.notes && (
                <div className="p-2.5 bg-muted/40 rounded-lg">
                  <span className="font-medium text-muted-foreground">Catatan Kemitraan:</span>
                  <p className="text-foreground mt-0.5">{selectedSupplier.notes}</p>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <Button onClick={() => setIsDetailOpen(false)}>Tutup</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Tambah Supplier */}
      <Modal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="Tambah Mitra Supplier Baru"
        description="Masukkan informasi penyedia bahan baku untuk TOAST,inc"
        maxWidth="lg"
      >
        <form onSubmit={handleSaveAdd} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="add-name">Nama Supplier *</Label>
            <Input
              id="add-name"
              required
              placeholder="Contoh: CV Roti Sejahtera"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="add-contact">Nomor Telepon / WhatsApp</Label>
              <Input
                id="add-contact"
                placeholder="Contoh: 0812-3456-7890"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="add-email">Email Bisnis</Label>
              <Input
                id="add-email"
                type="email"
                placeholder="order@supplier.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="add-address">Alamat Gudang / Kantor</Label>
            <Input
              id="add-address"
              placeholder="Jl. Perkantoran No. 10..."
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="add-rating">Rating Keandalan (1.0 - 5.0)</Label>
              <Input
                id="add-rating"
                type="number"
                step="0.1"
                min="1"
                max="5"
                value={formData.rating}
                onChange={(e) => setFormData({ ...formData, rating: parseFloat(e.target.value) || 5 })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="add-notes">Catatan & Bahan Dipasok</Label>
              <Input
                id="add-notes"
                placeholder="Keterangan kontrak, bahan rutin..."
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)} disabled={isSubmitting}>
              Batal
            </Button>
            <Button type="submit" className="bg-amber-600 hover:bg-amber-700 text-white gap-2" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Simpan Supplier
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Edit Supplier */}
      <Modal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        title="Edit Data Supplier"
        description="Perbarui rincian kontak atau evaluasi rating supplier"
        maxWidth="lg"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="edit-name">Nama Supplier *</Label>
            <Input
              id="edit-name"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-contact">Nomor Telepon / WhatsApp</Label>
              <Input
                id="edit-contact"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-email">Email Bisnis</Label>
              <Input
                id="edit-email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-address">Alamat Gudang / Kantor</Label>
            <Input
              id="edit-address"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-rating">Rating Keandalan (1.0 - 5.0)</Label>
              <Input
                id="edit-rating"
                type="number"
                step="0.1"
                min="1"
                max="5"
                value={formData.rating}
                onChange={(e) => setFormData({ ...formData, rating: parseFloat(e.target.value) || 5 })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-notes">Catatan Tambahan</Label>
              <Input
                id="edit-notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => setIsEditOpen(false)} disabled={isSubmitting}>
              Batal
            </Button>
            <Button type="submit" className="bg-amber-600 hover:bg-amber-700 text-white gap-2" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Perbarui Data
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Konfirmasi Hapus */}
      <Modal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title="Konfirmasi Hapus Supplier"
        description="Apakah Anda yakin ingin menghapus data supplier ini? Tindakan ini tidak dapat dibatalkan."
        maxWidth="sm"
      >
        <div className="py-2">
          <p className="text-sm font-semibold text-foreground">
            {selectedSupplier?.name}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {selectedSupplier?.address || "Tidak ada alamat"}
          </p>
        </div>
        <div className="flex justify-end gap-2 pt-4 border-t">
          <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>
            Batal
          </Button>
          <Button variant="destructive" onClick={handleConfirmDelete} disabled={isSubmitting} className="gap-2">
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Hapus Supplier
          </Button>
        </div>
      </Modal>
    </>
  );
}
