"use client";

import { useState, useEffect } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { formatRupiah } from "@/lib/utils";
import { FinancialChartPoint } from "@/services/dashboard-service";

interface FinanceChartProps {
  data: FinancialChartPoint[];
}

export function FinanceChart({ data }: FinanceChartProps) {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!isMounted) {
    return (
      <div className="w-full h-72 flex items-center justify-center text-xs text-muted-foreground animate-pulse">
        Memuat visualisasi grafik arus kas...
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-xs text-muted-foreground">
        Belum ada data transaksi keuangan untuk ditampilkan.
      </div>
    );
  }

  return (
    <div className="w-full h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 10, right: 10, left: 10, bottom: 5 }}
        >
          <CartesianGrid strokeDasharray="3 3" opacity={0.2} vertical={false} />
          <XAxis
            dataKey="date"
            fontSize={11}
            tickLine={false}
            axisLine={{ stroke: "#e2e8f0" }}
          />
          <YAxis
            fontSize={11}
            tickLine={false}
            axisLine={false}
            tickFormatter={(val) =>
              val >= 1000000
                ? `${(val / 1000000).toFixed(1)}jt`
                : val >= 1000
                ? `${(val / 1000).toFixed(0)}rb`
                : `${val}`
            }
          />
          <Tooltip
            formatter={(value: number) => [formatRupiah(value), ""]}
            labelStyle={{ fontWeight: 600, color: "#1e293b", marginBottom: 4 }}
            contentStyle={{
              borderRadius: "8px",
              boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
              border: "1px solid #e2e8f0",
              fontSize: "12px",
            }}
          />
          <Legend
            verticalAlign="top"
            align="right"
            iconType="circle"
            wrapperStyle={{ paddingBottom: 12, fontSize: "12px" }}
          />
          <Bar
            name="Pemasukan"
            dataKey="income"
            fill="#10b981"
            radius={[4, 4, 0, 0]}
            maxBarSize={45}
          />
          <Bar
            name="Pengeluaran"
            dataKey="expense"
            fill="#f43f5e"
            radius={[4, 4, 0, 0]}
            maxBarSize={45}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
