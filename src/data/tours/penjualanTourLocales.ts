import type { Locale } from "@/context/LanguageContext";
import type { PageTourConfig, TourStep } from "@/types/tour";
import { penjualanTour } from "./penjualanTour";

type StepText = Pick<TourStep, "title" | "category" | "what" | "source" | "purpose">;
type PenjualanTranslations = Record<Exclude<Locale, "id">, { pageTitle: string; steps: Record<string, StepText> }>;

const TRANSLATIONS: PenjualanTranslations = {
  en: {
    pageTitle: "Sales & Returns History",
    steps: {
      "penjualan-kpi-revenue": {
        title: "Sales Revenue",
        category: "Period Summary",
        what: "Net POS sales revenue for the active date range and filters, along with completed transaction count and total discounts.",
        source: "Backend GET /admin/sales (summary.total_revenue): total_amount of completed, partial_refund, and refunded (with return records) sales minus refunded amounts (sale_returns.refund_amount).",
        purpose: "Measure POS product sales volume by date range, branch, or payment scheme (separate from service orders).",
      },
      "penjualan-kpi-cogs": {
        title: "Total Cost (COGS)",
        category: "Period Summary",
        what: "Accumulated Cost of Goods Sold (unit cost + pre-sale repair cost, or accessory cost) for sold items.",
        source: "Sum of sales.total_cogs on active sales minus COGS reversed via account 5001 when returned items are restocked.",
        purpose: "Baseline cost figure compared against revenue to compute gross profit.",
      },
      "penjualan-kpi-profit": {
        title: "Gross Profit",
        category: "Period Summary",
        what: "Difference between Sales Revenue and Total Cost (COGS), along with gross profit margin percentage.",
        source: "summary.gross_profit = Sales Revenue − Total COGS after return & COGS reversal adjustments; Margin = (Gross Profit / Revenue) × 100%.",
        purpose: "Evaluate direct product profitability for the selected period or branch (before operating expenses).",
      },
      "penjualan-kpi-cashflow": {
        title: "Cash In & Returns",
        category: "Period Summary",
        what: "Actual cash/bank inflow received from POS sales in the period, plus return counts and downgrade cash payouts.",
        source: "summary.total_paid: sum of sales.paid_amount minus cash refunds (sale_returns linked to an account). Also summarizes return totals and downgrade payouts.",
        purpose: "Verify real cash inflow (which may be lower than revenue when installments or trade-ins apply).",
      },
      "penjualan-filter-period": {
        title: "Period Presets & Date Range",
        category: "Filters & Audit",
        what: "Quick presets (All Time, Today, Last 7 Days, This Month, Last Month) and custom From/To date inputs.",
        source: "Sends start_date and end_date to GET /admin/sales, updating both the 4 KPI cards and the table below.",
        purpose: "Quickly audit daily, weekly, monthly, or custom-range revenue, COGS, and gross profit.",
      },
      "penjualan-filter-controls": {
        title: "Search & Advanced Filters",
        category: "Filters & Audit",
        what: "Search by Invoice No. or customer name, filter by Branch, Payment Type, Status, and Reset button.",
        source: "Filters the sales query server-side by invoice_number, customer, branch, payment_type, and status.",
        purpose: "Locate specific invoices quickly to reprint receipts, process returns, or audit per-branch performance.",
      },
      "penjualan-table": {
        title: "Sales & Invoice Audit Table",
        category: "Transaction List",
        what: "Detailed breakdown per POS invoice: invoice number, date & branch, customer, sale total, net COGS & gross profit, payment method/downgrade, and status.",
        source: "Paginated GET /admin/sales data. COGS and Gross Profit per row automatically reflect net values (net_total_cogs & net_gross_profit) after any returns.",
        purpose: "Inspect pricing and profit margin per invoice and monitor partial or full returns.",
      },
      "penjualan-row-actions": {
        title: "Invoice Actions: Receipt & Return / Warranty",
        category: "Transaction List",
        what: "Action buttons per row to view/reprint Receipts and process Returns or Warranty Claims.",
        source: "Receipt loads full invoice via GET /admin/sales/{id}. Return (available on completed or partial_refund with returnable items) submits to POST /admin/sales/{id}/return.",
        purpose: "Reprint receipts (Thermal 80mm, A4, PDF, WhatsApp text) and process Cash Refunds (with installment receivable reduction & restock option) or Unit Exchanges (1 IMEI unit with COGS difference journal).",
      },
      "penjualan-pagination": {
        title: "Pagination & Page Size",
        category: "Table Navigation",
        what: "Controls rows per page (10, 20, 50, or 100) and page navigation.",
        source: "Pagination metadata (total, current_page, last_page) from GET /admin/sales.",
        purpose: "Browse thousands of historical transactions smoothly without slowing down the browser.",
      },
    },
  },
  "zh-TW": {
    pageTitle: "銷售與退換貨紀錄",
    steps: {
      "penjualan-kpi-revenue": {
        title: "銷售營業額",
        category: "區間摘要",
        what: "所選期間與篩選條件下的 POS 淨銷售額，以及已完成交易筆數與總折扣。",
        source: "後端 GET /admin/sales (summary.total_revenue)：已完成、部分退貨與有退貨紀錄之訂單總額扣除退貨退款金額 (sale_returns.refund_amount)。",
        purpose: "評估特定期間、分店或付款方式的商品銷售額（不含維修服務收入）。",
      },
      "penjualan-kpi-cogs": {
        title: "總成本 (COGS)",
        category: "區間摘要",
        what: "已售商品的累計銷貨成本（機台成本＋售前維修成本，或配件進貨成本）。",
        source: "有效訂單之 sales.total_cogs 總和扣除退貨重新入庫 (restock) 所沖回的 5001 成本分錄。",
        purpose: "作為對照營業額與計算銷售毛利的成本基準。",
      },
      "penjualan-kpi-profit": {
        title: "銷售毛利",
        category: "區間摘要",
        what: "銷售營業額減去總成本 (COGS) 的差額，並顯示毛利率百分比。",
        source: "summary.gross_profit = 銷售營業額 − 退貨調整後總成本；毛利率 = (毛利 / 營業額) × 100%（尚未扣除房租／薪資等營業費用）。",
        purpose: "直接評估特定期間或分店的商品銷售獲利能力。",
      },
      "penjualan-kpi-cashflow": {
        title: "實收現金與退貨",
        category: "區間摘要",
        what: "該期間 POS 實際收到的現金／轉帳／頭期款金額，並列出退貨筆數與降級找現支出。",
        source: "summary.total_paid：sales.paid_amount 總和扣除由帳戶支出的現金退款，副標題同時摘要退貨總額與降級現金支出。",
        purpose: "核對實際收銀現金流入（若有分期或舊換新折抵，實收金額會低於營業額）。",
      },
      "penjualan-filter-period": {
        title: "期間快選與日期範圍",
        category: "篩選與稽核",
        what: "快速區間按鈕（全部時間、今天、最近 7 天、本月、上個月）與自訂起訖日期。",
        source: "將 start_date 與 end_date 傳送至 GET /admin/sales，同步更新上方 4 張指標卡與下方表格。",
        purpose: "方便進行每日、每週、每月或指定區間的營業額與毛利稽核。",
      },
      "penjualan-filter-controls": {
        title: "搜尋與進階篩選",
        category: "篩選與稽核",
        what: "依發票號碼／顧客搜尋，並可篩選分店、付款類型、訂單狀態及一鍵重設。",
        source: "於伺服器端依 invoice_number、顧客、branch、payment_type 與 status 進行過濾。",
        purpose: "快速找出特定單據以補印收據、辦理退換貨，或檢視單一分店與付款方式的業績。",
      },
      "penjualan-table": {
        title: "銷售與單據稽核表",
        category: "交易列表",
        what: "每筆 POS 發票明細：發票號碼、日期與分店、顧客、銷售總額、淨成本與淨毛利、付款方式／降級資訊與狀態。",
        source: "來自分頁 API GET /admin/sales；每列皆自動顯示扣除退貨後的淨成本 (net_total_cogs) 與淨毛利 (net_gross_profit)。",
        purpose: "逐筆稽核售價與毛利是否合理，並追蹤部分或全額退貨狀態。",
      },
      "penjualan-row-actions": {
        title: "單據操作：收據與退貨／保固",
        category: "交易列表",
        what: "每筆交易的操作按鈕：檢視／重印收據，以及辦理退貨或保固換機。",
        source: "收據透過 GET /admin/sales/{id} 載入；退貨按鈕送交至 POST /admin/sales/{id}/return。",
        purpose: "補印收據（熱感應 80mm、A4、PDF、WhatsApp 文字），以及處理現金退款（自動扣減分期應收與選擇是否退回庫存）或保固換機（限單台 IMEI 並自動記帳成本差額）。",
      },
      "penjualan-pagination": {
        title: "分頁與每頁筆數",
        category: "表格導覽",
        what: "設定每頁顯示筆數（10、20、50 或 100 筆）及換頁控制。",
        source: "來自 GET /admin/sales 回應中的分頁資訊 (total, current_page, last_page)。",
        purpose: "在累積大量歷史訂單時仍能流暢瀏覽每一頁資料。",
      },
    },
  },
  vi: {
    pageTitle: "Lịch sử Bán hàng & Trả hàng",
    steps: {
      "penjualan-kpi-revenue": {
        title: "Doanh thu Bán hàng",
        category: "Tổng hợp Kỳ",
        what: "Doanh thu thuần POS theo khoảng thời gian và bộ lọc đang chọn, kèm số đơn hoàn thành và tổng giảm giá.",
        source: "Backend GET /admin/sales (summary.total_revenue): tổng total_amount các đơn completed, partial_refund, refunded (có phiếu trả) trừ tiền hoàn trả (sale_returns.refund_amount).",
        purpose: "Đo lường doanh thu bán hàng POS theo ngày, chi nhánh hoặc hình thức thanh toán (tách biệt với doanh thu sửa chữa).",
      },
      "penjualan-kpi-cogs": {
        title: "Tổng Giá vốn (COGS)",
        category: "Tổng hợp Kỳ",
        what: "Tổng giá vốn hàng bán (vốn máy + phí sửa trước khi bán, hoặc vốn phụ kiện) của các mặt hàng đã bán.",
        source: "Tổng sales.total_cogs trừ phần giá vốn đã hoàn nhập kho (restock) qua bút toán đảo tài khoản 5001 khi trả hàng.",
        purpose: "Cơ sở đối chiếu với doanh thu để tính lợi nhuận gộp.",
      },
      "penjualan-kpi-profit": {
        title: "Lợi nhuận Gộp",
        category: "Tổng hợp Kỳ",
        what: "Chênh lệch giữa Doanh thu bán hàng và Tổng giá vốn (COGS), kèm tỷ lệ biên lợi nhuận gộp.",
        source: "summary.gross_profit = Doanh thu − Giá vốn sau điều chỉnh trả hàng; Biên lãi = (Lãi gộp / Doanh thu) × 100% (chưa trừ chi phí vận hành).",
        purpose: "Đánh giá trực tiếp hiệu quả sinh lời của hàng bán ra theo kỳ hoặc chi nhánh.",
      },
      "penjualan-kpi-cashflow": {
        title: "Tiền thực thu & Trả hàng",
        category: "Tổng hợp Kỳ",
        what: "Tổng tiền thực tế thu ngân đã nhận trong kỳ, kèm số lượt trả hàng và tiền chi hạ đời Trade-In.",
        source: "summary.total_paid: tổng sales.paid_amount trừ các khoản hoàn tiền mặt/chuyển khoản (sale_returns có account_id), kèm tóm tắt chi hạ đời.",
        purpose: "Đối soát dòng tiền thu thực tế (có thể thấp hơn doanh thu nếu có đơn trả góp chưa tất toán hoặc trừ trade-in).",
      },
      "penjualan-filter-period": {
        title: "Bộ lọc Thời gian & Ngày",
        category: "Lọc & Kiểm tra",
        what: "Nút chọn nhanh (Tất cả, Hôm nay, 7 ngày qua, Tháng này, Tháng trước) và ô chọn Từ ngày – Đến ngày.",
        source: "Gửi tham số start_date và end_date tới GET /admin/sales, tự động cập nhật cả 4 thẻ KPI và bảng bên dưới.",
        purpose: "Kiểm tra nhanh doanh thu, giá vốn và lãi gộp theo ngày, tuần, tháng hoặc khoảng tùy chọn.",
      },
      "penjualan-filter-controls": {
        title: "Tìm kiếm & Lọc nâng cao",
        category: "Lọc & Kiểm tra",
        what: "Tìm theo số hóa đơn/khách hàng, lọc Chi nhánh, Loại thanh toán, Trạng thái và nút Đặt lại.",
        source: "Lọc dữ liệu trên máy chủ theo invoice_number, customer, branch, payment_type và status.",
        purpose: "Tìm nhanh hóa đơn cần in lại, xử lý trả hàng hoặc kiểm tra doanh số từng chi nhánh.",
      },
      "penjualan-table": {
        title: "Bảng Kiểm tra Hóa đơn Bán hàng",
        category: "Danh sách Giao dịch",
        what: "Chi tiết từng hóa đơn POS: số hóa đơn, ngày & chi nhánh, khách hàng, tổng bán, COGS & lãi gộp ròng, thanh toán/hạ đời và trạng thái.",
        source: "Dữ liệu phân trang GET /admin/sales; cột COGS và Lãi gộp tự hiển thị giá trị ròng (net_total_cogs & net_gross_profit) sau trả hàng.",
        purpose: "Kiểm tra giá bán và biên lợi nhuận từng hóa đơn, theo dõi trạng thái trả một phần hay toàn bộ.",
      },
      "penjualan-row-actions": {
        title: "Thao tác Hóa đơn: In & Trả hàng / Bảo hành",
        category: "Danh sách Giao dịch",
        what: "Nút thao tác trên mỗi dòng để xem/in lại Hóa đơn và xử lý Trả hàng hoặc Đổi máy bảo hành.",
        source: "Nút Hóa đơn tải chi tiết qua GET /admin/sales/{id}. Nút Trả hàng gửi yêu cầu tới POST /admin/sales/{id}/return.",
        purpose: "In lại hóa đơn (Nhiệt 80mm, A4, PDF, tin nhắn WhatsApp) và xử lý Hoàn tiền (giảm nợ trả góp nếu có & tùy chọn nhập lại kho) hoặc Đổi máy bảo hành (1 máy IMEI kèm bút toán chênh lệch giá vốn).",
      },
      "penjualan-pagination": {
        title: "Phân trang & Số dòng",
        category: "Điều hướng Bảng",
        what: "Chọn số dòng mỗi trang (10, 20, 50 hoặc 100) và chuyển trang.",
        source: "Thông tin phân trang (total, current_page, last_page) từ GET /admin/sales.",
        purpose: "Duyệt hàng nghìn giao dịch lịch sử mượt mà không làm nặng trình duyệt.",
      },
    },
  },
  th: {
    pageTitle: "ประวัติการขาย & คืนสินค้า",
    steps: {
      "penjualan-kpi-revenue": {
        title: "ยอดขายสุทธิ",
        category: "สรุปช่วงเวลา",
        what: "ยอดขาย POS สุทธิตามช่วงเวลาและตัวกรองที่เลือก พร้อมจำนวนบิลที่สำเร็จและส่วนลดรวม",
        source: "จาก Backend GET /admin/sales (summary.total_revenue): ผลรวม total_amount ของบิลสถานะ completed, partial_refund และ refunded (ที่มีรายการคืน) หักยอดคืนเงิน (sale_returns.refund_amount)",
        purpose: "วัดยอดขายสินค้า POS ตามช่วงวันที่ สาขา หรือวิธีชำระเงิน (แยกจากรายได้งานซ่อม)",
      },
      "penjualan-kpi-cogs": {
        title: "ต้นทุนรวม (COGS)",
        category: "สรุปช่วงเวลา",
        what: "ต้นทุนขายสะสม (ต้นทุนเครื่อง + ค่าซ่อมก่อนขาย หรือต้นทุนอุปกรณ์เสริม) ของสินค้าที่ขายไปแล้ว",
        source: "ผลรวม sales.total_cogs ของบิลขาย หักต้นทุนสินค้าที่คืนกลับเข้าสต็อก (restock) ผ่านการกลับบัญชี 5001",
        purpose: "ใช้เป็นฐานต้นทุนเปรียบเทียบกับยอดขายเพื่อคำนวณกำไรขั้นต้น",
      },
      "penjualan-kpi-profit": {
        title: "กำไรขั้นต้น",
        category: "สรุปช่วงเวลา",
        what: "ส่วนต่างระหว่างยอดขายสุทธิและต้นทุนรวม (COGS) พร้อมอัตรากำไรขั้นต้นเป็นเปอร์เซ็นต์",
        source: "summary.gross_profit = ยอดขาย − ต้นทุนหลังหักรายการคืนสินค้า; อัตรากำไร = (กำไรขั้นต้น / ยอดขาย) × 100% (ยังไม่หักค่าเช่า/เงินเดือน)",
        purpose: "ประเมินความสามารถในการทำกำไรจากการขายสินค้าโดยตรงในแต่ละช่วงเวลาหรือสาขา",
      },
      "penjualan-kpi-cashflow": {
        title: "เงินสดรับจริง & การคืนเงิน",
        category: "สรุปช่วงเวลา",
        what: "เงินสด/เงินโอนที่ร้านได้รับจริงจากการขาย POS ในช่วงเวลานี้ พร้อมจำนวนคืนสินค้าและยอดจ่ายคืนดาวน์เกรด",
        source: "summary.total_paid: ผลรวม sales.paid_amount หักการคืนเงินสดออกจากบัญชี (sale_returns ที่มี account_id) พร้อมสรุปยอดเทิร์นดาวน์เกรด",
        purpose: "ตรวจสอบกระแสเงินสดรับจริง (อาจน้อยกว่ายอดขายหากมีบิลผ่อนค้างชำระหรือหักเทิร์น)",
      },
      "penjualan-filter-period": {
        title: "ตัวกรองช่วงเวลา & วันที่",
        category: "ตัวกรอง & ตรวจสอบ",
        what: "ปุ่มทางลัดช่วงเวลา (ทั้งหมด, วันนี้, 7 วันล่าสุด, เดือนนี้, เดือนที่แล้ว) และช่องเลือกวันที่ ตั้งแต่ – ถึง",
        source: "ส่งพารามิเตอร์ start_date และ end_date ไปยัง GET /admin/sales เพื่ออัปเดตทั้งการ์ด KPI 4 ใบและตารางด้านล่าง",
        purpose: "ตรวจสอบยอดขาย ต้นทุน และกำไรรายวัน รายสัปดาห์ รายเดือน หรือช่วงวันที่เฉพาะเจาะจง",
      },
      "penjualan-filter-controls": {
        title: "ค้นหา & ตัวกรองขั้นสูง",
        category: "ตัวกรอง & ตรวจสอบ",
        what: "ค้นหาตามเลขที่บิลหรือชื่อลูกค้า กรองตามสาขา รูปแบบการจ่าย สถานะ และปุ่มรีเซ็ต",
        source: "กรองข้อมูลฝั่งเซิร์ฟเวอร์ตาม invoice_number, customer, branch, payment_type และ status",
        purpose: "ค้นหาบิลเฉพาะเจาะจงเพื่อพิมพ์ใบเสร็จซ้ำ ดำเนินการคืนสินค้า หรือตรวจยอดแยกสาขา",
      },
      "penjualan-table": {
        title: "ตารางตรวจสอบบิลขาย",
        category: "รายการธุรกรรม",
        what: "รายละเอียดบิล POS แต่ละใบ: เลขที่บิล วันที่และสาขา ลูกค้า ยอดขาย ต้นทุนและกำไรสุทธิ วิธีจ่าย/ดาวน์เกรด และสถานะ",
        source: "ข้อมูลแบบแบ่งหน้าจาก GET /admin/sales โดยคอลัมน์ต้นทุนและกำไรแสดงค่าสุทธิหลังหักการคืนสินค้า (net_total_cogs & net_gross_profit) อัตโนมัติ",
        purpose: "ตรวจสอบราคาขายและกำไรรายบิลอย่างละเอียด พร้อมติดตามสถานะคืนบางส่วนหรือคืนเต็มจำนวน",
      },
      "penjualan-row-actions": {
        title: "จัดการบิล: พิมพ์ใบเสร็จ & คืนสินค้า / เคลมประกัน",
        category: "รายการธุรกรรม",
        what: "ปุ่มจัดการในแต่ละแถวสำหรับดู/พิมพ์ใบเสร็จซ้ำ และดำเนินการคืนสินค้าหรือเคลมเปลี่ยนเครื่อง",
        source: "ปุ่มใบเสร็จโหลดรายละเอียดจาก GET /admin/sales/{id} ส่วนปุ่มคืนสินค้าส่งคำสั่งไปยัง POST /admin/sales/{id}/return",
        purpose: "พิมพ์ใบเสร็จซ้ำ (Thermal 80mm, A4, PDF, ข้อความ WhatsApp) และทำเรื่องคืนเงิน (ปรับยอดลูกหนี้ผ่อน & เลือกคืนเข้าสต็อก) หรือเปลี่ยนเครื่องทดแทน (เฉพาะเครื่อง IMEI 1 เครื่องพร้อมลงบัญชีส่วนต่างต้นทุน)",
      },
      "penjualan-pagination": {
        title: "การแบ่งหน้า & จำนวนแถว",
        category: "การนำทางตาราง",
        what: "กำหนดจำนวนรายการต่อหน้า (10, 20, 50 หรือ 100 แถว) และปุ่มเปลี่ยนหน้า",
        source: "ข้อมูลการแบ่งหน้า (total, current_page, last_page) จาก GET /admin/sales",
        purpose: "เรียกดูประวัติบิลขายย้อนหลังนับพันรายการได้ลื่นไหลไม่หน่วงเบราว์เซอร์",
      },
    },
  },
};

export function getPenjualanTour(locale: Locale): PageTourConfig {
  if (locale === "id") return penjualanTour;
  const localized = TRANSLATIONS[locale];
  return {
    ...penjualanTour,
    pageTitle: localized.pageTitle,
    steps: penjualanTour.steps.map((step) => ({
      ...step,
      ...(localized.steps[step.id] ?? {}),
    })),
  };
}
