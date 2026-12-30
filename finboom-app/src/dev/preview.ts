// DEVELOPMENT ONLY. A signed-in fake user with synthetic sample data, so every screen can be checked
// on an emulator without real credentials (Google's passkey step does not complete on one). It is switched
// on only by EXPO_PUBLIC_UI_PREVIEW=true at bundle time; a normal build leaves it undefined and nothing
// here runs. All figures are made up and unrelated to any real account.

import { bulkPut, clearAllStores } from "@/lib/offline/db"

export const PREVIEW = process.env.EXPO_PUBLIC_UI_PREVIEW === "true"

/** True when sample mode talks to the local mock server (`npm run mock-api`). Never true for a real address. */
export const MOCK_API = PREVIEW && /^http:\/\/localhost(:\d+)?\/?$/.test(process.env.EXPO_PUBLIC_API_BASE_URL ?? "")

export const PREVIEW_USER = {
  id: "preview-user",
  email: "preview@example.com",
  firstName: "Rizwan",
  fullName: "Rizwan Preview",
  imageUrl: undefined as string | undefined,
  role: "admin" as string | undefined,
}

const UID = PREVIEW_USER.id
const PID = "preview-profile"

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
const daysAgo = (n: number) => iso(new Date(Date.now() - n * 86_400_000))
const monthsAgo = (n: number) => {
  const d = new Date()
  d.setMonth(d.getMonth() - n, 1)
  return iso(d)
}
const stamp = new Date().toISOString()
const base = { user_id: UID, created_at: stamp, updated_at: stamp }

export async function seedPreviewData(): Promise<void> {
  // Start clean: a leftover auto-created profile would otherwise become active and hide the sample data.
  await clearAllStores()
  await bulkPut("profiles", [{ id: PID, user_id: UID, name: "Personal", type: "personal", is_default: true, created_at: stamp }])

  await bulkPut("accounts", [
    { id: "a-cash", ...base, profile_id: PID, name: "Cash", type: "cash", opening_balance: 3500, opening_date: monthsAgo(6), credit_limit: null, bill_due_day: null },
    { id: "a-bank", ...base, profile_id: PID, name: "HDFC Savings", type: "bank", opening_balance: 52000, opening_date: monthsAgo(6), credit_limit: null, bill_due_day: null },
    { id: "a-card1", ...base, profile_id: PID, name: "Slice Credit Card", type: "credit_card", opening_balance: -18500, opening_date: monthsAgo(6), credit_limit: 150000, bill_due_day: 22 },
    { id: "a-card2", ...base, profile_id: PID, name: "Axis Card", type: "credit_card", opening_balance: 0, opening_date: monthsAgo(6), credit_limit: 80000, bill_due_day: 4 },
  ])

  await bulkPut("assets", [
    { id: "as1", ...base, profile_id: PID, name: "Infosys", asset_class: "stocks", current_value: 38200, invested_value: 29800, currency: "INR" },
    { id: "as2", ...base, profile_id: PID, name: "HDFC Bank", asset_class: "stocks", current_value: 24650, invested_value: 26100, currency: "INR" },
    { id: "as3", ...base, profile_id: PID, name: "Reliance Industries", asset_class: "stocks", current_value: 17900, invested_value: 14250, currency: "INR" },
    { id: "as4", ...base, profile_id: PID, name: "Parag Parikh Flexi Cap", asset_class: "mutual_funds", current_value: 46300, invested_value: 36000, currency: "INR" },
    { id: "as5", ...base, profile_id: PID, name: "UTI Nifty 50 Index", asset_class: "mutual_funds", current_value: 21800, invested_value: 18500, currency: "INR" },
    { id: "as6", ...base, profile_id: PID, name: "SBI Fixed Deposit", asset_class: "fixed_deposits", current_value: 60000, invested_value: 55000, currency: "INR" },
  ])

  await bulkPut("liabilities", [
    { id: "l1", ...base, profile_id: PID, name: "Bike loan", liability_type: "car_loan", outstanding_amount: 42000, original_amount: 90000, interest_rate: 10.5, emi_amount: 3800, currency: "INR" },
  ])

  const tx = (id: string, type: "income" | "expense", category: string, amount: number, ago: number, account: string | null, description?: string) => ({
    id, ...base, profile_id: PID, type, category, amount, currency: "INR", description, date: daysAgo(ago), account_id: account,
  })
  await bulkPut("transactions", [
    tx("t1", "income", "salary", 78000, 6, "a-bank", "December salary"),
    tx("t2", "expense", "rent", 18000, 5, "a-bank", "Rent"),
    tx("t3", "expense", "groceries", 3240, 4, "a-card1", "Weekly groceries"),
    tx("t4", "expense", "food", 640, 3, "a-card1", "Dinner out"),
    tx("t5", "expense", "transport", 1200, 3, "a-cash", "Cab rides"),
    tx("t6", "expense", "shopping", 7499, 2, "a-card1", "Headphones"),
    tx("t7", "expense", "utilities", 1860, 2, "a-bank", "Electricity bill"),
    tx("t8", "expense", "entertainment", 499, 1, "a-card2", "Streaming"),
    tx("t9", "expense", "food", 320, 0, "a-cash", "Tea and snacks"),
    tx("t10", "expense", "health", 1450, 0, "a-bank", "Pharmacy"),
    tx("t11", "expense", "shopping", 5200, 38, "a-card1", "Shoes"),
    tx("t12", "expense", "food", 4100, 36, "a-bank", "Groceries"),
    tx("t13", "income", "salary", 78000, 36, "a-bank", "November salary"),
  ])

  await bulkPut("snapshots", Array.from({ length: 8 }, (_, i) => {
    const nw = 120000 + i * 21000 + (i % 3) * 4000
    return {
      id: `s${i}`, ...base, profile_id: PID, total_assets: nw + 42000, total_liabilities: 42000, net_worth: nw,
      asset_breakdown: { stocks: nw * 0.4, mutual_funds: nw * 0.35, fixed_deposits: nw * 0.25, _cash_and_bank: 30000, _card_dues: 18500 },
      currency: "INR", snapshot_date: monthsAgo(7 - i),
    }
  }))

  await bulkPut("goals", [
    { id: "g1", ...base, profile_id: PID, name: "Emergency fund", target_amount: 300000, current_amount: 140000, currency: "INR", target_date: daysAgo(-300), inflation_rate: 6, linked_assets: ["as6"] },
    { id: "g2", ...base, profile_id: PID, name: "Europe trip", target_amount: 250000, current_amount: 62000, currency: "INR", target_date: daysAgo(-500), inflation_rate: 6, linked_assets: [] },
  ])

  await bulkPut("sips", [
    { id: "sp1", ...base, profile_id: PID, name: "Parag Parikh Flexi Cap", fund_name: "Parag Parikh Flexi Cap", amount: 10000, currency: "INR", sip_day: 28, active: true, reminder_enabled: true },
    { id: "sp2", ...base, profile_id: PID, name: "UTI Nifty 50 Index", fund_name: "UTI Nifty 50 Index", amount: 5000, currency: "INR", sip_day: 31, active: true, reminder_enabled: true },
  ])

  await bulkPut("parties", [
    { id: "pa1", user_id: UID, name: "Anil", created_at: stamp },
    { id: "pa2", user_id: UID, name: "Meera", created_at: stamp },
  ])
  await bulkPut("party_transactions", [
    { id: "pt1", user_id: UID, party_id: "pa1", type: "lent", amount: 12000, currency: "INR", date: daysAgo(20), created_at: stamp },
    { id: "pt2", user_id: UID, party_id: "pa1", type: "received_back", amount: 4000, currency: "INR", date: daysAgo(8), created_at: stamp },
    { id: "pt3", user_id: UID, party_id: "pa2", type: "lent", amount: 2500, currency: "INR", date: daysAgo(3), due_date: daysAgo(-10), created_at: stamp },
  ])

  await bulkPut("budgets", [
    { id: "b1", ...base, profile_id: PID, month: iso(new Date()).slice(0, 7), category: "food", amount: 6000 },
    { id: "b2", ...base, profile_id: PID, month: iso(new Date()).slice(0, 7), category: "shopping", amount: 10000 },
  ])
}
