import { prisma } from "@/lib/prisma";
import { getActiveFinancePeriodFilter } from "@/lib/finance-period";

export interface DashboardSummary {
  totalIngredients: number;
  totalStockQty: number;
  totalStockValue: number;
  lowStockCount: number;
  totalIncome: number;
  totalExpense: number;
  netProfit: number;
  financePeriodLabel: string;
  totalPurchases: number;
  totalUsages: number;
}

export interface LowStockIngredient {
  id: number;
  name: string;
  currentStock: number;
  minStock: number;
  unit: string;
  category: string;
  pricePerUnit: number;
}

export interface RecentTransactionItem {
  id: number;
  transactionNumber: string;
  type: "INCOME" | "EXPENSE";
  category: string;
  amount: number;
  transactionDate: Date;
  description: string | null;
}

export interface RecentPurchaseItem {
  id: number;
  invoiceNumber: string;
  purchaseDate: Date;
  supplierName: string;
  totalAmount: number;
  itemCount: number;
}

export interface RecentUsageItem {
  id: number;
  usageNumber: string;
  usageDate: Date;
  notes: string | null;
  items: {
    ingredientName: string;
    quantity: number;
    unitSymbol: string;
  }[];
}

export interface FinancialChartPoint {
  date: string;
  income: number;
  expense: number;
  net: number;
}

export interface DashboardData {
  summary: DashboardSummary;
  lowStockItems: LowStockIngredient[];
  recentTransactions: RecentTransactionItem[];
  recentPurchases: RecentPurchaseItem[];
  recentUsages: RecentUsageItem[];
  chartData: FinancialChartPoint[];
}

export async function getDashboardData(): Promise<DashboardData> {
  // 1. Fetch Ingredients and Stock statistics
  const ingredients = await prisma.ingredient.findMany({
    include: {
      unit: true,
      category: true,
    },
    orderBy: {
      name: "asc",
    },
  });

  const totalIngredients = ingredients.length;
  let totalStockQty = 0;
  let totalStockValue = 0;
  const lowStockItems: LowStockIngredient[] = [];

  for (const ing of ingredients) {
    totalStockQty += ing.currentStock;
    totalStockValue += ing.currentStock * ing.pricePerUnit;

    if (ing.currentStock <= ing.minStock) {
      lowStockItems.push({
        id: ing.id,
        name: ing.name,
        currentStock: ing.currentStock,
        minStock: ing.minStock,
        unit: ing.unit.symbol || ing.unit.name,
        category: ing.category.name,
        pricePerUnit: ing.pricePerUnit,
      });
    }
  }

  // 2. Fetch Transactions for active finance period (synced with /finance monthly & manual reset)
  const { where: financeWhere, periodLabel: financePeriodLabel } =
    await getActiveFinancePeriodFilter();

  const transactions = await prisma.transaction.findMany({
    where: financeWhere,
    orderBy: {
      transactionDate: "desc",
    },
  });

  let totalIncome = 0;
  let totalExpense = 0;

  for (const trx of transactions) {
    if (trx.type === "INCOME") {
      totalIncome += trx.amount;
    } else if (trx.type === "EXPENSE") {
      totalExpense += trx.amount;
    }
  }

  const netProfit = totalIncome - totalExpense;

  // 3. Recent 5 Transactions
  const recentTransactions: RecentTransactionItem[] = transactions.slice(0, 5).map((t) => ({
    id: t.id,
    transactionNumber: t.transactionNumber,
    type: t.type,
    category: t.category,
    amount: t.amount,
    transactionDate: t.transactionDate,
    description: t.description,
  }));

  // 4. Fetch Recent 5 Purchases
  const purchases = await prisma.purchase.findMany({
    take: 5,
    orderBy: {
      purchaseDate: "desc",
    },
    include: {
      supplier: true,
      details: true,
    },
  });

  const totalPurchases = await prisma.purchase.count();

  const recentPurchases: RecentPurchaseItem[] = purchases.map((p) => ({
    id: p.id,
    invoiceNumber: p.invoiceNumber,
    purchaseDate: p.purchaseDate,
    supplierName: p.supplier.name,
    totalAmount: p.totalAmount,
    itemCount: p.details.length,
  }));

  // 5. Fetch Recent 5 Usages
  const usages = await prisma.usage.findMany({
    take: 5,
    orderBy: {
      usageDate: "desc",
    },
    include: {
      details: {
        include: {
          ingredient: {
            include: {
              unit: true,
            },
          },
        },
      },
    },
  });

  const totalUsages = await prisma.usage.count();

  const recentUsages: RecentUsageItem[] = usages.map((u) => ({
    id: u.id,
    usageNumber: u.usageNumber,
    usageDate: u.usageDate,
    notes: u.notes,
    items: u.details.map((d) => ({
      ingredientName: d.ingredient.name,
      quantity: d.quantity,
      unitSymbol: d.ingredient.unit.symbol,
    })),
  }));

  // 6. Generate Financial Chart Points (Group by Date formatted DD/MM)
  // Sort oldest to newest for chronological chart display
  const chartMap: { [dateKey: string]: { income: number; expense: number } } = {};

  const chronologicalTransactions = [...transactions].reverse();

  for (const trx of chronologicalTransactions) {
    const d = new Date(trx.transactionDate);
    const day = String(d.getDate()).padStart(2, "0");
    const month = d.toLocaleDateString("id-ID", { month: "short" });
    const key = `${day} ${month}`;

    if (!chartMap[key]) {
      chartMap[key] = { income: 0, expense: 0 };
    }

    if (trx.type === "INCOME") {
      chartMap[key].income += trx.amount;
    } else {
      chartMap[key].expense += trx.amount;
    }
  }

  const chartData: FinancialChartPoint[] = Object.keys(chartMap).map((key) => {
    const income = chartMap[key].income;
    const expense = chartMap[key].expense;
    return {
      date: key,
      income,
      expense,
      net: income - expense,
    };
  });

  // Fallback if no transactions yet
  if (chartData.length === 0) {
    chartData.push({ date: "Hari Ini", income: 0, expense: 0, net: 0 });
  }

  return {
    summary: {
      totalIngredients,
      totalStockQty,
      totalStockValue,
      lowStockCount: lowStockItems.length,
      totalIncome,
      totalExpense,
      netProfit,
      financePeriodLabel,
      totalPurchases,
      totalUsages,
    },
    lowStockItems,
    recentTransactions,
    recentPurchases,
    recentUsages,
    chartData,
  };
}
