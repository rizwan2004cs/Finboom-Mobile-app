# FinBoom — Mobile UI Rebuild Spec

> Goal: rebuild the FinBoom web UI **1:1** as a native mobile prototype. Every value below is copied verbatim from source. Citations are `path:line`.
> Currency note: the app stores everything in **INR**; foreign-currency entries are converted to INR on save. The `{symbol}`/`{currencySymbol}` shown in some labels comes from the user's selected display currency (`useCurrency`), defaulting to `₹`.

---

## 1. Visual System

All values copied from `src/app/globals.css` unless noted.

### 1.1 Root color tokens — light (`:root`, `globals.css:21-47`)

| Token | Value |
| --- | --- |
| `--background` | `#f5f5f7` |
| `--foreground` | `#1d1d1f` |
| `--card` | `rgba(255, 255, 255, 0.6)` |
| `--card-foreground` | `#1d1d1f` |
| `--primary` | `#1d1d1f` |
| `--primary-foreground` | `#ffffff` |
| `--secondary` | `rgba(245, 245, 247, 0.8)` |
| `--secondary-foreground` | `#6e6e73` |
| `--accent` | `#1d1d1f` |
| `--accent-foreground` | `#ffffff` |
| `--destructive` | `#ff3b30` |
| `--muted` | `rgba(245, 245, 247, 0.6)` |
| `--muted-foreground` | `#86868b` |
| `--border` | `rgba(255, 255, 255, 0.4)` |
| `--radius` | `1.25rem` |

### 1.2 Root color tokens — dark (`.dark`, `globals.css:49-71`)

| Token | Value |
| --- | --- |
| `--background` | `#000000` |
| `--foreground` | `#f5f5f7` |
| `--card` | `rgba(30, 30, 32, 0.6)` |
| `--card-foreground` | `#f5f5f7` |
| `--primary` | `#f5f5f7` |
| `--primary-foreground` | `#000000` |
| `--secondary` | `rgba(44, 44, 46, 0.5)` |
| `--secondary-foreground` | `rgba(255, 255, 255, 0.58)` |
| `--accent` | `#f5f5f7` |
| `--accent-foreground` | `#000000` |
| `--destructive` | `#ff453a` |
| `--muted` | `rgba(44, 44, 46, 0.4)` |
| `--muted-foreground` | `rgba(255, 255, 255, 0.40)` |
| `--border` | `rgba(255, 255, 255, 0.12)` |

### 1.3 Liquid-glass tokens

Light (`globals.css:38-46`):

| Token | Value |
| --- | --- |
| `--glass-bg` | `rgba(255, 255, 255, 0.55)` |
| `--glass-border` | `rgba(255, 255, 255, 0.8)` |
| `--glass-blur` | `24px` |
| `--glass-saturate` | `180%` |
| `--glass-shadow` | `0 2px 16px rgba(0, 0, 0, 0.06), 0 1px 3px rgba(0, 0, 0, 0.04)` |
| `--glass-highlight` | `rgba(255, 255, 255, 0.9)` |
| `--glass-inner-shadow` | `inset 0 1px 2px rgba(255, 255, 255, 0.7)` |
| `--glass-refraction` | `linear-gradient(135deg, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0.05) 50%, rgba(255,255,255,0.3) 100%)` |

Dark (`globals.css:65-70`):

| Token | Value |
| --- | --- |
| `--glass-bg` | `rgba(38, 38, 40, 0.75)` |
| `--glass-border` | `rgba(255, 255, 255, 0.14)` |
| `--glass-shadow` | `0 2px 16px rgba(0, 0, 0, 0.35), 0 1px 3px rgba(0, 0, 0, 0.2)` |
| `--glass-highlight` | `rgba(255, 255, 255, 0.1)` |
| `--glass-inner-shadow` | `inset 0 1px 1px rgba(255, 255, 255, 0.08)` |
| `--glass-refraction` | `linear-gradient(135deg, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0.02) 50%, rgba(255,255,255,0.05) 100%)` |
| `--glass-blur` / `--glass-saturate` | inherited from light (`24px` / `180%`) |

### 1.4 `.liquid-glass` rule (`globals.css:189-247`)

```css
.liquid-glass {
  position: relative;
  background: var(--glass-bg);
  backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  border: 1px solid var(--glass-border);
  border-radius: var(--radius); /* 1.25rem */
  box-shadow:
    var(--glass-inner-shadow),
    var(--glass-shadow),
    0 0 0 1px rgba(0, 0, 0, 0.03);
  transition: transform 0.3s cubic-bezier(0.25,0.46,0.45,0.94),
              box-shadow 0.3s cubic-bezier(0.25,0.46,0.45,0.94);
  transform: perspective(1200px) translateZ(0);
}
.liquid-glass > * { position: relative; z-index: 1; }
```

**`::before` specular highlight (top refraction layer, `globals.css:212-220`):**

```css
.liquid-glass::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: var(--glass-refraction);
  pointer-events: none;
  z-index: 0;
}
```

**`::after` inner edge glow (`globals.css:223-231`):**

```css
.liquid-glass::after {
  content: '';
  position: absolute;
  inset: 1px;
  border-radius: calc(var(--radius) - 1px);
  box-shadow: inset 0 0.5px 0 var(--glass-highlight);
  pointer-events: none;
  z-index: 0;
}
```

**Hover (`globals.css:234-247`):** light → `transform: perspective(1200px) translateZ(10px) translateY(-2px);` and `box-shadow: var(--glass-inner-shadow), 0 8px 32px rgba(0,0,0,0.1), 0 2px 8px rgba(0,0,0,0.06);`. Dark hover shadow → `var(--glass-inner-shadow), 0 8px 32px rgba(0,0,0,0.5), 0 2px 8px rgba(0,0,0,0.3)`.

### 1.5 `.glass-elevated` — used for sheets/modals/nav (`globals.css:412-426`)

```css
.glass-elevated {
  background: rgba(243, 242, 245, 0.95);
  backdrop-filter: blur(60px) saturate(200%);
  -webkit-backdrop-filter: blur(60px) saturate(200%);
  border: none;
  box-shadow: 0 1px 0 rgba(0, 0, 0, 0.04);
}
.dark .glass-elevated {
  background: rgba(19, 19, 21, 0.95);
  backdrop-filter: blur(60px) saturate(200%);
  border: none;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.04);
}
```

### 1.6 `.glass-input` (`globals.css:431-461`)

```css
.glass-input {
  background: rgba(255, 255, 255, 0.5);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.5);
  border-radius: 0.75rem;
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.04);
  transition: all 0.2s ease;
}
.glass-input:focus {
  background: rgba(255, 255, 255, 0.7);
  border-color: rgba(0, 0, 0, 0.1);
  box-shadow: inset 0 1px 2px rgba(0,0,0,0.04), 0 0 0 3px rgba(29,29,31,0.08);
}
.dark .glass-input {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.2);
}
.dark .glass-input:focus {
  background: rgba(255, 255, 255, 0.1);
  border-color: rgba(255, 255, 255, 0.2);
  box-shadow: inset 0 1px 2px rgba(0,0,0,0.2), 0 0 0 3px rgba(245,245,247,0.06);
}
```

### 1.7 Buttons

- **`.liquid-glass-btn-primary`** (`globals.css:315-354`): `background: var(--primary)` (`#1d1d1f` light / `#f5f5f7` dark), `border-radius: 0.75rem`, `padding: 0.625rem 1.25rem`, `font-size: 0.875rem`, `font-weight: 600`, `color: var(--primary-foreground)`; box-shadow `inset 0 1px 0 rgba(255,255,255,0.15), 0 4px 16px rgba(0,0,0,0.15)`; hover `scale(1.04) translateY(-1px)`; active `scale(0.97)`; `::before` overlay `linear-gradient(180deg, rgba(255,255,255,0.12) 0%, transparent 50%)`.
- **`.liquid-glass-btn`** (secondary glass, `globals.css:254-312`): `background: var(--glass-bg)`, `backdrop-filter: blur(20px) saturate(var(--glass-saturate))`, `border: 1px solid var(--glass-border)`, `border-radius: 0.75rem`, `font-weight: 500`.
- **`.liquid-glass-btn-destructive`** (`globals.css:357-396`): `background: #ff3b30` (dark `#ff453a`), white text, `font-weight: 600`, box-shadow `inset 0 1px 0 rgba(255,255,255,0.18), 0 4px 16px rgba(255,59,48,0.28)`; hover bg `#e0352b` (dark `#ff5a50`).

### 1.8 `mesh-bg` radial gradients (`globals.css:478-494`)

Light:
```css
.mesh-bg {
  background-image:
    radial-gradient(at 10% 10%, rgba(0, 113, 227, 0.08) 0px, transparent 50%),
    radial-gradient(at 90% 20%, rgba(147, 51, 234, 0.06) 0px, transparent 45%),
    radial-gradient(at 80% 80%, rgba(52, 199, 89, 0.07) 0px, transparent 50%),
    radial-gradient(at 40% 90%, rgba(255, 149, 0, 0.05) 0px, transparent 45%),
    radial-gradient(at 50% 50%, rgba(88, 86, 214, 0.04) 0px, transparent 60%);
}
```
Dark:
```css
.dark .mesh-bg {
  background-image:
    radial-gradient(at 10% 10%, rgba(10, 132, 255, 0.1) 0px, transparent 50%),
    radial-gradient(at 90% 20%, rgba(147, 51, 234, 0.07) 0px, transparent 45%),
    radial-gradient(at 80% 80%, rgba(48, 209, 88, 0.06) 0px, transparent 50%),
    radial-gradient(at 40% 90%, rgba(255, 159, 10, 0.05) 0px, transparent 45%),
    radial-gradient(at 50% 50%, rgba(94, 92, 230, 0.06) 0px, transparent 60%);
}
```

### 1.9 Film grain overlay (`body::after`, `globals.css:110-119`)

`opacity: 0.018`; fixed full-screen; `mix-blend-mode: overlay`; `z-index: 9999`; SVG `feTurbulence baseFrequency='0.9' numOctaves='2'` noise tile 300×300.

### 1.10 Typography & radius

- Fonts (`layout.tsx:9-27`): `--font-sans` = **Inter**; `--font-serif` = **Source Serif 4**; `--font-mono` = **JetBrains Mono**; `--font-display` = **Playfair Display**. Body stack (`globals.css:100`): `var(--font-sans), "Inter", -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', system-ui, sans-serif`.
- Radius scale used in components: cards/sheets `rounded-2xl` (1rem) and `--radius` `1.25rem` for `.liquid-glass`; sheet top `rounded-t-3xl` (1.5rem); inputs/buttons `rounded-xl` (0.75rem); pills `rounded-full`; small chips `rounded-lg` (0.5rem).
- Observed type scale (Tailwind): headings `text-xl font-bold` (page titles) / `text-lg font-bold` (modal titles); body `text-sm`; helper text `text-xs` and `text-[11px]` / `text-[10px]`; the big amount input in transaction/party modals is `text-2xl font-bold`; calculator hero stat `text-3xl md:text-4xl font-serif` (`tools/ui.tsx:171`).
- Secondary-text legibility overrides (`globals.css:510-512`): `.text-[#86868b]` → `#48484a` (light) / `#aeaeb2` (dark); `.text-[#6e6e73]` → `#3a3a3c` / `#aeaeb2`.

### 1.11 Modal / bottom-sheet shell pattern

Two shells are used:

**A. Glass sheet** (asset, goal, party-transaction modals — e.g. `add-asset-modal.tsx:67-83`):
```
<div class="fixed inset-0 z-60 flex items-end sm:items-center justify-center">
  <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" (tap to close) />
  <div class="relative w-full sm:max-w-md glass-elevated rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[90vh] overflow-y-auto">
    <!-- mobile grab handle --> <div class="sm:hidden flex justify-center pt-3"><div class="w-10 h-1 rounded-full bg-black/[0.08] dark:bg-white/20" /></div>
    <!-- header --> <div class="flex items-center justify-between p-5 border-b border-black/[0.04] dark:border-white/[0.06]"> <h2 class="text-lg font-bold">…</h2> <button>X</button> </div>
    <form class="p-5 pb-8 sm:pb-5 space-y-4"> … </form>
  </div>
</div>
```

**B. Solid sheet** (transaction, sip, party modals — `add-transaction-modal.tsx:123-135`): same structure but card is `bg-[#ffffff] dark:bg-[#1c1c1e] rounded-t-3xl sm:rounded-2xl border border-white/40 dark:border-white/[0.08] shadow-xl`.

**C. Centered dialog** (liability modal — `liabilities/page.tsx:351-356`): `fixed inset-0 z-50 flex items-center justify-center p-4`; scrim `bg-black/20 backdrop-blur-sm`; card `w-full max-w-md bg-white/80 dark:bg-[#1c1c1e]/95 backdrop-blur-2xl rounded-2xl p-6 border border-white/40 dark:border-white/[0.08] shadow-2xl shadow-black/[0.08] space-y-4 max-h-[90vh] overflow-y-auto` — no grab handle; has explicit Cancel + submit buttons.

Standard text-input class (light): `px-4 py-3 rounded-xl bg-[#f5f5f7] border-0 text-sm text-[#1d1d1f] placeholder:text-[#86868b] focus:outline-none focus:ring-2 focus:ring-[#1d1d1f]/10`. Close button uses lucide `X` icon. Submit button is full-width `bg-[#1d1d1f] text-white` `rounded-xl py-3 font-medium`, shows a spinning `Loader2` + "Saving..." while saving.

---

## 2. Constants, enums & category lists (verbatim from `src/lib/constants.ts`)

### 2.1 Asset classes (`constants.ts:2-25`) — `id` is the stored `assets.asset_class`

| id | label | icon |
| --- | --- | --- |
| `stocks` | Stocks (Indian) | TrendingUp |
| `mutual_funds` | Mutual Funds | PieChart |
| `fixed_deposits` | Fixed Deposits | Lock |
| `ppf` | PPF | Shield |
| `epf` | EPF / PF | ShieldCheck |
| `nps` | NPS | Landmark |
| `ssy` | Sukanya Samriddhi (SSY) | Heart |
| `sgb` | Sovereign Gold Bonds | Award |
| `gold` | Physical Gold | Gem |
| `silver` | Silver | CircleDot |
| `real_estate` | Real Estate | Home |
| `crypto` | Cryptocurrency | Bitcoin |
| `savings_account` | Savings Account | Wallet |
| `recurring_deposit` | Recurring Deposit | RefreshCw |
| `bonds` | Bonds / Debentures | FileText |
| `elss` | ELSS (Tax Saving MF) | Receipt |
| `ulip` | ULIP | Umbrella |
| `lic` | LIC / Insurance | ShieldPlus |
| `us_stocks` | US Stocks | Globe |
| `international` | International Assets | Globe2 |
| `cash` | Cash | Banknote |
| `other` | Other | MoreHorizontal |

### 2.2 Liability types (`constants.ts:29-37`) — stored `liabilities.liability_type`

| id | label | icon |
| --- | --- | --- |
| `home_loan` | Home Loan | Home |
| `car_loan` | Car Loan | Car |
| `personal_loan` | Personal Loan | User |
| `education_loan` | Education Loan | GraduationCap |
| `credit_card` | Credit Card Debt | CreditCard |
| `gold_loan` | Gold Loan | Gem |
| `other` | Other | MoreHorizontal |

### 2.3 Expense categories (`constants.ts:41-59`) — `transactions.category` when type=expense; also budget categories

| id | label | icon |
| --- | --- | --- |
| `rent` | Rent | Home |
| `groceries` | Groceries | ShoppingCart |
| `utilities` | Utilities | Zap |
| `transport` | Transport | Car |
| `food` | Food & Dining | UtensilsCrossed |
| `health` | Health & Medical | Stethoscope |
| `education` | Education | GraduationCap |
| `entertainment` | Entertainment | Film |
| `shopping` | Shopping | ShoppingBag |
| `insurance` | Insurance Premium | Shield |
| `emi` | EMI | CreditCard |
| `investment` | Investment | TrendingUp |
| `subscriptions` | Subscriptions | Repeat |
| `personal` | Personal Care | Sparkles |
| `travel` | Travel | Plane |
| `gifts` | Gifts & Donations | Gift |
| `other` | Other | MoreHorizontal |

### 2.4 Income categories (`constants.ts:61-71`) — `transactions.category` when type=income

| id | label | icon |
| --- | --- | --- |
| `salary` | Salary | Briefcase |
| `freelance` | Freelance | Laptop |
| `business` | Business Income | Building2 |
| `rental` | Rental Income | Home |
| `interest` | Interest | Percent |
| `dividends` | Dividends | DollarSign |
| `capital_gains` | Capital Gains | TrendingUp |
| `gift` | Gift / Bonus | Gift |
| `other` | Other | MoreHorizontal |

### 2.5 Party transaction types (`constants.ts:73-78`) — `party_transactions.type`

| id | label | icon | description |
| --- | --- | --- | --- |
| `lent` | I Gave (Lent) | ArrowUpRight | Money you gave to someone |
| `received_back` | Received Back | ArrowDownLeft | Money returned to you |
| `borrowed` | I Took (Borrowed) | ArrowDownRight | Money you borrowed |
| `paid_back` | Paid Back | ArrowUpLeft | Money you returned |

### 2.6 Currencies (`constants.ts:82-93`) — `code` stored in `currency` columns

| code | symbol | name |
| --- | --- | --- |
| `INR` | ₹ | Indian Rupee |
| `USD` | $ | US Dollar |
| `EUR` | € | Euro |
| `GBP` | £ | British Pound |
| `SGD` | S$ | Singapore Dollar |
| `AED` | د.إ | UAE Dirham |
| `AUD` | A$ | Australian Dollar |
| `CAD` | C$ | Canadian Dollar |
| `JPY` | ¥ | Japanese Yen |
| `CHF` | Fr | Swiss Franc |

### 2.7 Profile types (`types.ts:107`, used in `profiles/page.tsx:142`)

Enum: `personal | spouse | parent | child | business`. The create-form button order is: **spouse, parent, child, personal, business** (`profiles/page.tsx:142`). Default selected: `spouse` (`profiles/page.tsx:21`).

### 2.8 Macro buckets for portfolio analytics (`finance/portfolio.ts:9-50`)

`asset_class → bucket` map: equity = {stocks, mutual_funds, elss, us_stocks, international, crypto}; debt = {fixed_deposits, ppf, epf, nps, ssy, recurring_deposit, bonds, ulip, lic}; gold = {gold, silver, sgb}; real_estate = {real_estate}; cash = {savings_account, cash}; other = {other}. Labels: Equity/Debt/Gold/Real estate/Cash/Other. Tax-saver classes (80C): {elss, ppf, epf, nps, ssy, lic, ulip}. Liquid classes: {stocks, mutual_funds, savings_account, cash, us_stocks, international, crypto, gold, silver, bonds}.

---

## 3. Forms

Legend for control types: text · number · currency (number with ₹/symbol affix) · select (dropdown via `CustomSelect`) · segmented (button group) · grid-picker (icon grid of options) · date · toggle (switch) · checkbox · textarea · multiselect.

### 3.1 Add / Edit Asset — `components/modals/add-asset-modal.tsx`

Screen: **Assets** (`app/dashboard/assets/page.tsx`). Opened via "Add Asset" header button / "Add" empty-state; edit via pencil icon per row (`assets/page.tsx:234-239`). Shell: glass sheet. Title: `Add Asset` / `Edit Asset` (`:78`).

| # | Label | key (db col) | Control | Required | Default | Placeholder/helper | Validation | Unit | Options / notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Name | `name` | text | Yes | edit: existing, else "" | `e.g. Reliance Industries` | HTML `required` | — | — |
| 2 | Asset Class | `asset_class` | select | Yes (has value) | `stocks` | — | — | — | Full asset-class list (§2.1), value=id label=label |
| 3 | Current Value | `current_value` | number | Yes | edit value, else "" | `0` | `required`, `step=0.01`; `parseFloat||0` | display symbol | converted to INR on save via `toINR(value, currency)` |
| 4 | Invested Value | `invested_value` | number | No | edit value, else "" | `0` | `step=0.01`; `parseFloat||0` | display symbol | converted to INR on save |
| 5 | Currency | `currency` | select | — | `INR` | — | — | — | Currency list (§2.6); label `"{symbol} {code}"`. On save persisted as `"INR"` (input currency only used for conversion) |
| 6 | Units (optional) | `units` | number | No | edit value, else "" | `e.g. 100` | `step=0.0001`; null if blank | — | — |
| 7 | Notes (optional) | `notes` | textarea | No | "" | `Any additional details...` | rows=2; null if blank | — | — |

Submit button: `Add Asset` (create) / `Update Asset` (edit). No delete inside modal — delete is the row trash icon on the Assets screen → confirm dialog "Delete this asset?" (destructive) (`assets/page.tsx:60-65`). On save, persists `updated_at` and `currency:"INR"`.

### 3.2 Add / Edit Liability — inline `AddLiabilityModal` in `app/dashboard/liabilities/page.tsx:291-501`

Screen: **Liabilities**. Opened via "Add Loan" header button; edit via pencil per row. Shell: centered dialog (variant C) with explicit Cancel + submit. Title: `Add Liability` / `Edit Liability` (`:357`).

| # | Label | key | Control | Required | Default | Placeholder | Validation | Unit | Options / notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Name | `name` | text | Yes | "" | `e.g. Home Loan - SBI` | `required`; submit disabled if empty | — | — |
| 2 | Type | `liability_type` | grid-picker (3-col) | Yes | `home_loan` | — | — | — | Liability types (§2.2), icon + label; NOT NULL in schema |
| 3 | Outstanding Amount | `outstanding_amount` | number | Yes | "" | `₹` | `required`; submit disabled if empty; `parseFloat||0` | ₹ | — |
| 4 | Original Amount | `original_amount` | number | No | "" | `₹` | `parseFloat||0` | ₹ | — |
| 5 | Interest Rate (%) | `interest_rate` | number | No | "" | `8.5` | `step=0.01`; `parseFloat||0` | % | — |
| 6 | EMI Amount | `emi_amount` | number | No | "" | `₹/month` | null if blank | ₹/month | — |
| 7 | Start Date | `start_date` | date | No | "" | — | null if blank | — | — |
| 8 | End Date | `end_date` | date | No | "" | — | null if blank | — | — |
| 9 | Notes (optional) | `notes` | textarea | No | "" | `Any additional details...` | rows=2; null if blank | — | — |

Buttons: **Cancel** (left) + **Add Liability**/**Update** (right, disabled while saving or name/outstanding empty). Save errors surfaced inline in a rose pill. Delete: row trash icon → "Delete this liability?" (destructive) (`liabilities/page.tsx:40-45`).

**Derived values shown on the Liabilities list/insights (not in the form):**
- Per-row progress % = `(original_amount − outstanding_amount) / original_amount × 100` (`:139-141`), shown as "{n}% paid" + bar.
- Summary: Total Outstanding = Σ outstanding; Monthly EMI = Σ emi_amount; Paid Off = `max(0, Σoriginal − Σoutstanding)` (`:47-50`).
- EMI-to-income ratio = `totalEmi / avgMonthlyIncome × 100`; status bands: >40% "Stretched" (rose), >30% "Manageable" (amber), else "Comfortable" (emerald) (`:205-209`). Avg monthly income = income over last 6 months ÷ months with income (`:222-231`).
- Smart payoff order = liabilities with outstanding>0 and rate>0 sorted by interest_rate desc (avalanche) (`:233-235`).

### 3.3 Add / Edit Transaction — `components/modals/add-transaction-modal.tsx`

Screen: **Transactions** (`app/dashboard/transactions/page.tsx`). Edit via pencil per row; delete via trash → "Delete this transaction?" (destructive) (`transactions/page.tsx:65`). Shell: solid sheet. Title: `Add Transaction` / `Edit Transaction` (`:131`).

| # | Label | key | Control | Required | Default | Placeholder/helper | Validation | Unit | Options / conditional |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | (Type) | `type` | segmented (2: Expense \| Income) | — | `expense` | — | switching resets `category:""` | — | values `expense`/`income`; affects category grid |
| 2 | Amount ({symbol}) | `amount` | number | Yes | "" | `0` (large centered) | `required`, `step=0.01`; submit disabled if blank; `parseFloat||0` | display symbol | stored `currency:"INR"` |
| 3 | Category | `category` | grid-picker (4-col, icons) | — (falls back to `categories[0].id`) | "" | — | — | — | Expense list (§2.3) or Income list (§2.4) depending on type |
| 4 | Description (optional) | `description` | text | No | "" | `e.g. Swiggy order` | null if blank | — | — |
| 5 | Date | `date` | date | — | today (`YYYY-MM-DD`) | — | — | — | — |
| 6 | Spent for (optional) | `spent_for_party_id` | select | No | "" (For myself) | helper: "If spent for someone else, it will be tracked as receivable" | — | — | **expense only**; options: "For myself" + parties; `+` button reveals inline new-party form (Name*/Phone/Notes) |
| 7 | Due Date (optional) | `due_date` | date | No | "" | — | — | — | **shown only when a party is selected** |

Submit: `Add Transaction` / `Update Transaction` (disabled while saving or amount empty). Side-effects: if expense + party selected on create, also inserts a `party_transactions` row (`type:"lent"`, linked via `linked_transaction_id`). On edit, syncs linked party-transaction amount/date.

Inline "new party" sub-form fields: Name * (text, autofocus), Phone (tel), Notes (text); buttons **Add Party** (disabled until name) / **Cancel**.

### 3.4 Add Party Transaction — `components/modals/add-party-transaction-modal.tsx`

Screen: **Parties** (`app/dashboard/parties/page.tsx`); opened to add an entry or to "settle" (preselects party + type). Shell: glass sheet. Title: `Party Transaction` (`:188`). Accepts props `preselectedPartyId`, `preselectedType`.

| # | Label | key | Control | Required | Default | Placeholder/helper | Validation | Unit | Options / conditional |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Type | `type` | grid-picker (2-col) | — | `preselectedType` or `lent` | — | — | — | Party tx types (§2.5): lent / received_back / borrowed / paid_back (icon + label) |
| 2 | Party | `party_id` | select (glass variant) | Yes | `preselectedPartyId` or "" | `Select person` | submit disabled if empty | — | parties list; `+` button reveals inline new-party form |
| 3 | Amount ({symbol}) | `amount` | number | Yes | "" | `0` (large centered) | `required`, `step=0.01`; submit disabled if blank | display symbol | stored `currency:"INR"` |
| 4 | Date | `date` | date | — | today | — | — | — | — |
| 5 | Reminder / Due Date (optional) | `due_date` | date | No | "" | — | null if blank | — | **shown only when type is `lent` or `borrowed`** |
| 6 | Notes (optional) | `notes` | text | No | "" | `e.g. For trip expenses` | null if blank | — | — |

Submit: `Add Entry` (disabled while saving or amount/party empty). Side-effect: auto-creates a linked `transactions` row — received_back→income/other "Received back from {party}", paid_back→expense/other "Paid back to {party}", lent→expense/other "Lent to {party}", borrowed→income/other "Borrowed from {party}" — then stores `linked_transaction_id`.

Delete (on Parties screen): per-entry trash → `handleDelete` removes the party_transaction and its linked transaction (no confirm dialog for a single entry). Delete party: trash on party → "Delete Party?" custom dialog: "This will also delete all transactions with this party. This cannot be undone." with **Cancel** / red **Delete** (`parties/page.tsx:664-678`).

### 3.5 Add Party — `components/modals/add-party-modal.tsx`

Shell: solid sheet. Title: `Add Party` (`:47`).

| # | Label | key | Control | Required | Default | Placeholder | Validation |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Name * | `name` | text | Yes | "" | `e.g. Rahul, Mom, Ankit` | `required`; trimmed; submit disabled if empty |
| 2 | Phone (optional) | `phone` | tel | No | "" | `e.g. 9876543210` | null if blank |
| 3 | Notes (optional) | `notes` | text | No | "" | `e.g. College friend` | null if blank |

Submit: `Add Party`.

### 3.6 Edit Party — `components/modals/edit-party-modal.tsx`

Identical fields to Add Party (Name*/Phone/Notes), prefilled from the party. Title `Edit Party`; submit `Save Changes` (`:45,:87`).

### 3.7 Add / Edit SIP — `components/modals/add-sip-modal.tsx`

Screen: **SIPs** (`app/dashboard/sips/page.tsx`). Edit via pencil; delete via trash → "Delete this SIP?" (destructive) (`sips/page.tsx:50`). Shell: solid sheet. Title `Add SIP` / `Edit SIP` (`:80`).

| # | Label | key | Control | Required | Default | Placeholder/helper | Validation | Unit |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | SIP Name | `name` | text | Yes | "" | `e.g. Monthly Index SIP` | `required`; submit disabled if empty | — |
| 2 | Fund Name (optional) | `fund_name` | text | No | "" | `e.g. UTI Nifty 50 Index Fund` | null if blank | — |
| 3 | Amount ({symbol}) | `amount` | number | Yes | "" | `0` | `required`, `min=1`, `step=any`; submit disabled if blank; `parseFloat||0` | display symbol |
| 4 | Day of month | `sip_day` | number | Yes | `1` | `1` | `min=1 max=31`; clamped to 1–31 on save | — |
| (helper) | — | — | — | — | — | "Days after the 28th fall back to the last day in shorter months." | — | — |
| 5 | Active | `active` | toggle | — | `true` | desc: "Counts toward your monthly total" | — | — |
| 6 | Reminders | `reminder_enabled` | toggle | — | `true` | desc: "Push notification before the SIP date" | — | — |
| 7 | Notes (optional) | `notes` | textarea | No | "" | — | rows=2; null if blank | — |

Stored `currency:"INR"`, `updated_at`. Submit: `Add SIP` / `Update SIP`. Save errors shown inline ("Couldn't save SIP: {error}"). Toggle component (`SipToggle`, `:188-214`): `role=switch`, track `bg-[#1d1d1f] dark:bg-white` when on / `bg-[#d1d1d6] dark:bg-white/20` off, 44×24 (`h-6 w-11`) with 20px knob.

### 3.8 Add Budget — inline panel in `app/dashboard/budget/page.tsx`

Screen: **Budget**. Not a sheet — an inline "Add budget category" panel (`:359-410`) toggled by the header "Add" button. Month is chosen by a prev/next month picker at top (`:276-286`).

| # | Label | key | Control | Required | Default | Placeholder | Validation | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Category | `category` | chip-picker | Yes | none | — | — | Only expense categories **not already budgeted** this month (§2.3); selected chip highlights |
| 2 | Amount | `amount` | number | Yes | "" | `Amount` | `parseFloat`, must be `>0` (NaN/≤0 rejected); Enter submits | shown only after a category is picked |
| (implicit) | Month | `month` | — | — | current month `YYYY-MM` | — | — | from month picker, not an input |

Add button label: `Add`. Edit existing budget: inline number field per card with **Save**/**Cancel** (`:466-488`); `amount` must be >0. Delete: per-card trash (no confirm) (`:500-508`). Bulk helpers: **Auto-suggest** (avg of last 3 months' spend per category, rounded up to nearest ₹500) and **Copy last month**.

**Derived values shown:** per-category `pct = min(spent/amount × 100, 100)`, `remaining = max(amount − spent, 0)`, `isOver = spent > amount`; bar color red if over, amber if >70%, else primary. Summary: `budgetedSpent = Σ spend on budgeted categories`, `overallPct = min(budgetedSpent/totalBudget × 100, 100)`, "Day {currentDay} of {daysInMonth}" (`:101-118`).

### 3.9 Add / Edit Goal — inline `GoalFormModal` in `app/dashboard/goals/page.tsx:204-393`

Screen: **Goals**. Add via header; edit via pencil; delete via trash → "Delete this goal?" (destructive) (`goals/page.tsx:49`). Shell: glass sheet. Title `Add Goal` / `Edit Goal` (`:272`). Close button is `×` glyph (not X icon).

| # | Label | key | Control | Required | Default | Placeholder | Validation | Unit | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Goal Name | `name` | text | Yes | "" | `e.g. Retirement Fund` | `required` | — | — |
| 2 | Target Amount | `target_amount` | number | Yes | "" | `₹0` | `required`, `min=1`, `step=any`; must be finite & >0 (toast "Enter a target amount greater than 0.") | ₹ | — |
| 3 | Current Amount | `current_amount` | number | No | "" | `₹0` | `parseFloat||0` | ₹ | used only when no linked assets |
| 4 | Target Date | `target_date` | date | Yes | **today + 5 years** (`YYYY-MM-DD`) | — | `required` | — | — |
| 5 | Inflation Rate (%) | `inflation_rate` | number | No | `6` | — | `step=0.1`; `parseFloat||6` | % | — |
| 6 | Link Assets (optional) | `linked_assets` | multiselect (checkbox list) | No | `[]` | — | — | — | **only rendered if assets exist**; each row shows asset name + current value |
| 7 | Notes (optional) | `notes` | textarea | No | "" | — | rows=2; null if blank | — | — |

Stored `currency:"INR"`, `updated_at`. Submit: `Create Goal` / `Update Goal`.

**Derived values shown on the Goals list (`goals/page.tsx:112-184`):**
- `funded` = if `linked_assets` present, Σ current_value of linked assets; else `current_amount` (`finance/goals.ts:10-16`).
- `progress %` = `funded / target_amount × 100` (`finance/goals.ts:19-23`), bar capped at 100%.
- `yearsLeft` = `max(0, (targetDate − now) / (365.25·day))`.
- `inflationAdjusted = target × (1 + inflation_rate/100)^yearsLeft` (`goals/page.tsx:17-19`).
- `monthlyRequired` = `max(0, inflationAdjusted − funded) / (yearsLeft·12)` (or the remaining amount if yearsLeft≤0).

### 3.10 Take Snapshot — `app/dashboard/snapshots/page.tsx` (action, no form)

Screen: **Net Worth Snapshots**. The "Take Snapshot" button computes and persists — there is **no input form**. It reads current assets + liabilities, computes `total_assets = Σ current_value`, `total_liabilities = Σ outstanding_amount`, `net_worth = assets − liabilities`, and an `asset_breakdown` map keyed by `asset_class`; persists with `snapshot_date = today (local)`, `currency:"INR"` (`:51-96`). If a snapshot already exists for today it is updated, not duplicated. Delete: per-row trash → "Delete this snapshot?" (destructive) (`:101`). Chart range segmented control: `1M | 6M | 1Y | 3Y | 5Y | All` (default `All`). Per-row change % = `(net_worth − prevNetWorth)/prevNetWorth × 100`.

### 3.11 Health Check form — `app/dashboard/health/page.tsx`

Screen: **Financial Health Check**. Inline (not a sheet); three cards, each with a checkbox gate + conditional number fields; a single **Save Health Check** button at the bottom. Persisted to `health_checks` per profile. `{currencySymbol}` from display currency.

| # | Label | key | Control | Required | Default | Placeholder | Conditional | Unit |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | I have term insurance | `has_term_insurance` | checkbox | — | `false` | — | — | — |
| 2 | Cover Amount ({sym}) | `term_insurance_cover` | number | No | `0` | `e.g. 10000000` | **shown only if has_term_insurance** | currency |
| 3 | I have health insurance | `has_health_insurance` | checkbox | — | `false` | — | — | — |
| 4 | Cover Amount ({sym}) | `health_insurance_cover` | number | No | `0` | `e.g. 500000` | **shown only if has_health_insurance** | currency |
| 5 | Monthly Expenses ({sym}) | `monthly_expenses` | number | No | `0` | `e.g. 50000` | — | currency |
| 6 | Months Saved | `emergency_fund_months` | number | No | `0` | `e.g. 3` | `step=0.5` | months |

Save button: `Save Health Check` (toast "Health check saved" / error). Helper texts: Term card "Recommended: 10x annual income"; Health card "Min ₹5,00,000 or 50% of annual income"; Emergency card "Recommended: 6 months of expenses". When `monthly_expenses>0` shows "You need {6×expenses} for 6 months".

**Computed (display only):** `annualIncome = monthlyIncome×12` (monthlyIncome = avg of last-6-months income ÷ months-with-income, `:56-70`). `idealTermCover = annualIncome×10`; `idealHealthCover = max(500000, annualIncome×0.5)`; `idealEmergencyMonths = 6`. `termScore = has_term ? min(100, cover/idealTerm×100) : 0`; `healthScore = has_health ? min(100, cover/max(idealHealth,1)×100) : 0`; `emergencyScore = min(100, months/6×100)`; `overallScore = round((term+health+emergency)/3)`. Score ring color (`scoreHex`): ≥80 `#10b981`, ≥45 `#f59e0b`, else `#f43f5e`.

**Wealth Check (top card) — `finance/wealth-check.ts`:** weighted 0–100 across 7 dimensions with weights: allocation 1.2, emergency 1.2, insurance 1.0, tax 0.8, debt 1.0, savings 1.0, goals 0.8. `score = Σ(score·weight)/Σweight`. Status bands: ≥75 strong (emerald), ≥45 fair (amber), else weak (rose). Grade: ≥80 Excellent, ≥65 Good, ≥45 Fair, else "Needs work". Dimension formulas: emergency `min(100, months/6×100)`; insurance avg of term/health scores; tax `min(100, taxSaverInvested/150000×100)`; debt EMI-ratio bands (≤20%→100, ≥60%→0, linear between) or debt-to-asset fallback; savings `min(100, savingsRate/0.3×100)` over last 6 months; goals avg funded %.

### 3.12 Add Profile — inline form in `app/dashboard/profiles/page.tsx:123-175`

Screen: **Profiles**. Toggled by "New Profile". No edit form (profiles are create / switch / delete only). Switch by tapping a card; delete via trash (non-active only) → "Delete this profile and all associated data?" (destructive); cannot delete the active profile (alert) (`:61-73`).

| # | Label | key | Control | Required | Default | Placeholder | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Profile Name | `name` | text | Yes | "" | `e.g. Spouse, Parents, Business` | autofocus; trimmed |
| 2 | Type | `type` | grid-picker (3-col) | — | `spouse` | — | options order: spouse, parent, child, personal, business |

Buttons: **Create** + **Cancel**. Active profile card has `ring-2 ring-[#34c759]` and a green check.

### 3.13 Settings — `app/dashboard/settings/page.tsx` (preferences, not a single form)

Sections, each a `liquid-glass` card:
- **Account**: avatar + name + email (read-only).
- **Appearance**: segmented `light | dark | system` (default `light`); persisted to `localStorage["theme"]`.
- **PIN Lock**: `<PinSetup />` — 4-digit PIN, works offline.
- **Currency**: `CustomSelect` over currencies, label `"{symbol} {code} - {name}"` (§2.6); "Fetch latest rates" button (disabled offline) + last-updated timestamp.
- **Email Notifications**: three toggles (switch, green `#34c759` when on) — keys `reminders` ("Reminders & alerts" / "SIP debits, due payments and goal milestones."), `weekly_summary` ("Weekly net-worth report" / "A weekly summary of how your wealth changed."), `blog` ("New articles" / "Occasional money guides from the FinBoom blog."). Optimistic toggle via `/api/email/preferences`.
- **Export Data**: **Export JSON** / **Export CSV** buttons (exports assets, liabilities, transactions, goals, snapshots, profiles, parties, party_transactions, budgets).
- **Sign Out** button.
- **Danger Zone**: **Delete Account** (`liquid-glass-btn-destructive`) → double confirm ("Are you sure?…" then "Last chance!…"), deletes all tables + signs out.

---

## 4. Calculators (`/tools`)

Router `components/tools/calculator-island.tsx` maps slug → component. Shared layout `CalcLayout` (`tools/ui.tsx:7-20`): two `liquid-glass` panels in a `grid lg:grid-cols-[1fr_1.1fr]` (inputs left, results right). Inputs use `MoneyInput` (number field with `prefix`/`suffix`, default prefix `₹`, spinners hidden) + `Slider` (range, `accent` color). `Field` shows label + live value pill (`text-accent`). `Segmented` is the button group. Results use `Stat` (hero = `text-3xl md:text-4xl font-serif text-accent`) and `SplitBar` (invested vs gains). Formatting: `formatINR` (`₹` + en-IN, 0 decimals), `formatINRCompact` (Cr/L/K), `formatPct` (1 decimal). All math in `lib/finance/calculators.ts`.

Registry metadata (titles/taglines/FAQs) in `lib/tools.ts`. Slugs: `sip`, `step-up-sip`, `lumpsum`, `fd`, `xirr`, `hra`, `income-tax`.

### 4.1 SIP Calculator (`sip` → `sip-calculator.tsx`)

| Input | key | Control | Default | Min | Max | Step | Unit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Monthly investment | `monthly` | MoneyInput + Slider | `10000` | 500 | 200000 | 500 | ₹ |
| Expected return (p.a.) | `rate` | MoneyInput + Slider | `12` | 1 | 30 | 0.5 | % p.a. |
| Time period | `years` | MoneyInput + Slider | `15` | 1 | 40 | 1 | years |

Computes `sipFutureValue(monthly, rate, years)` (`calculators.ts:14-31`): `n = round(years·12)`, `i = rate/100/12`, `invested = monthly·n`; if `i=0` FV=`monthly·n` else `FV = monthly · ((1+i)^n − 1)/i · (1+i)` (start-of-month). Outputs: Future value, Invested, Est. returns (`gains = FV − invested`).

### 4.2 Step-Up SIP (`step-up-sip` → `step-up-sip-calculator.tsx`)

| Input | key | Default | Min | Max | Step | Unit |
| --- | --- | --- | --- | --- | --- | --- |
| Starting monthly investment | `monthly` | `10000` | 500 | 200000 | 500 | ₹ |
| Annual step-up | `stepUp` | `10` | 0 | 25 | 1 | % / yr |
| Expected return (p.a.) | `rate` | `12` | 1 | 30 | 0.5 | % p.a. |
| Time period | `years` | `15` | 1 | 40 | 1 | years |

Computes `stepUpSipFutureValue(monthly, rate, years, stepUp)` (`calculators.ts:37-58`): monthly contribution rises by `stepUp%` every 12 months; each month compounds for its remaining tenure. Also computes a flat `sipFutureValue` to show the extra corpus the step-up adds.

### 4.3 Lumpsum (`lumpsum` → `lumpsum-calculator.tsx`)

| Input | key | Default | Min | Max | Step | Unit |
| --- | --- | --- | --- | --- | --- | --- |
| Investment amount | `amount` | `500000` | 10000 | 10000000 | 10000 | ₹ |
| Expected return (p.a.) | `rate` | `12` | 1 | 30 | 0.5 | % p.a. |
| Time period | `years` | `10` | 1 | 40 | 1 | years |

Computes `lumpsumFutureValue` (`calculators.ts:61-68`): `FV = principal · (1 + rate/100)^years` (compounded annually).

### 4.4 FD (`fd` → `fd-calculator.tsx`)

| Input | key | Default | Min | Max | Step | Unit / options |
| --- | --- | --- | --- | --- | --- | --- |
| Deposit amount | `principal` | `500000` | 10000 | 10000000 | 10000 | ₹ |
| Interest rate (p.a.) | `rate` | `7` | 1 | 12 | 0.1 | % p.a. |
| Tenure | `years` | `5` | 1 | 20 | 1 | years |
| Compounding | `freq` | `4` (Quarterly) | — | — | — | segmented: Quarterly=4 · Monthly=12 · Half-yearly=2 · Yearly=1 |

Computes `fdMaturity(principal, rate, years, freq)` (`calculators.ts:74-83`): `FV = principal · (1 + rate/100/f)^(f·years)`, `f = max(1, compoundingPerYear)`. Outputs Maturity value, Deposited, Interest earned.

### 4.5 XIRR (`xirr` → `xirr-calculator.tsx`)

Dynamic cash-flow list (no fixed fields). Each row: **type** select (`Invested` = outflow/negative, rose · `Received` = inflow/positive, emerald), **date** (date input), **amount** (₹ number, min 0). Rows add/remove; "+ Add cash flow" appends `{date: today, amount: 50000, kind: invest}`.

Default rows (`xirr-calculator.tsx:23-28`): Invested ₹100000 @ 3yr ago; Invested ₹100000 @ 2yr ago; Invested ₹100000 @ 1yr ago; Received ₹380000 @ today.

Computes `xirr(flows)` (`calculators.ts:263-300`): Newton-Raphson (seed 0.1, 100 iters) with bisection fallback over `[-0.9999, 100]`; needs ≥1 negative and ≥1 positive flow else returns null ("—"). Outputs XIRR % (annualised), Total invested, Total received, Absolute gain = received − invested.

### 4.6 HRA Exemption (`hra` → `hra-calculator.tsx`) — all inputs annual

| Input | key | Default | Step | Unit / options |
| --- | --- | --- | --- | --- |
| Basic salary (annual) | `basic` | `600000` | 10000 | ₹ (hint "Basic + DA for the year") |
| HRA received (annual) | `hra` | `300000` | 10000 | ₹ |
| Rent paid (annual) | `rent` | `240000` | 10000 | ₹ |
| City type | `metro` | `metro` | — | segmented: Metro (50%) · Non-metro (40%) |

Computes `hraExemption(basic, hra, rent, isMetro)` (`calculators.ts:115-133`): exempt = least of (actual HRA, `rent − 0.1·basic` (floored at 0), `(metro?0.5:0.4)·basic`); taxable = `max(0, hra − exempt)`. Results show the three candidate values with the winning (smallest) one highlighted.

### 4.7 Income Tax / Tax Regime (`income-tax` → `tax-regime-calculator.tsx`) — FY 2025-26

| Input | key | Default | Step | Unit / options |
| --- | --- | --- | --- | --- |
| Gross annual income | `income` | `1500000` | 50000 | ₹ |
| Income type | `salaried` | `yes` (Salaried) | — | segmented: Salaried · Non-salaried |
| 80C | `sec80c` | `150000` | 10000 | ₹ (capped at 150000) |
| 80D (health) | `sec80d` | `25000` | 5000 | ₹ |
| NPS 80CCD(1B) | `nps` | `50000` | 10000 | ₹ (capped at 50000) |
| Home loan interest | `homeLoan` | `0` | 10000 | ₹ (capped at 200000) |
| HRA exemption | `hra` | `0` | 10000 | ₹ |
| Other | `other` | `0` | 10000 | ₹ |

`oldDeductions = min(80C,150000) + 80D + min(NPS,50000) + min(homeLoan,200000) + HRA + other`. Computes `compareRegimes(income, oldDeductions, salaried)` (`calculators.ts:229-240`).

- **New regime** (`computeNewRegimeTax`): standard deduction ₹75,000 if salaried; slabs (`calculators.ts:140-148`): 0% ≤4L, 5% 4–8L, 10% 8–12L, 15% 12–16L, 20% 16–20L, 25% 20–24L, 30% >24L; 87A rebate makes taxable ≤12L tax-free; +4% cess.
- **Old regime** (`computeOldRegimeTax`): standard deduction ₹50,000 if salaried; slabs: 0% ≤2.5L, 5% 2.5–5L, 20% 5–10L, 30% >10L; 87A rebate if taxable ≤5L; +4% cess.

Results: two `RegimeCard`s (New / Old) each showing total tax + taxable income, the cheaper one badged **Lower**; a banner states which regime saves how much (`savings = |oldTax − newTax|`). Disclaimer notes surcharge above ₹50L is excluded.

---

## 5. Screen → form/affordance index

| Screen (route) | Add | Edit | Delete affordance |
| --- | --- | --- | --- |
| Assets (`/dashboard/assets`) | Add Asset sheet; Import button | pencil → same sheet | row trash → "Delete this asset?"; "Clear All" per filtered class |
| Liabilities (`/dashboard/liabilities`) | Add Loan dialog | pencil → dialog | row trash → "Delete this liability?" |
| Transactions (`/dashboard/transactions`) | Add Transaction sheet | pencil → sheet | row trash → "Delete this transaction?" |
| Budget (`/dashboard/budget`) | inline Add panel | inline amount edit | per-card trash (no confirm) |
| Parties (`/dashboard/parties`) | Party Transaction sheet; Add Party | Edit Party sheet | entry trash (no confirm); party trash → "Delete Party?" dialog |
| Goals (`/dashboard/goals`) | Add Goal sheet | pencil → sheet | row trash → "Delete this goal?" |
| SIPs (`/dashboard/sips`) | Add SIP sheet | pencil → sheet | row trash → "Delete this SIP?" |
| Snapshots (`/dashboard/snapshots`) | Take Snapshot (action) | — | row trash → "Delete this snapshot?" |
| Health (`/dashboard/health`) | inline form | inline form | — |
| Profiles (`/dashboard/profiles`) | New Profile inline | — (no edit) | card trash → "Delete this profile…" (non-active only) |
| Settings (`/dashboard/settings`) | — | preferences inline | Delete Account (double confirm) |
| Tools (`/tools/[slug]`) | calculators (no persistence) | — | — |

All destructive confirms use `useAppDialog().showConfirm(..., { destructive: true })`.
