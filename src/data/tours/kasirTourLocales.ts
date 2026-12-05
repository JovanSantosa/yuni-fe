import type { Locale } from "@/context/LanguageContext";
import type { PageTourConfig, TourStep } from "@/types/tour";
import { kasirTour } from "./kasirTour";

type StepText = Pick<TourStep, "title" | "category" | "what" | "source" | "purpose">;
type KasirTranslations = Record<Exclude<Locale, "id">, { pageTitle: string; steps: Record<string, StepText> }>;

const TRANSLATIONS: KasirTranslations = {
  en: {
    pageTitle: "Cashier (POS)",
    steps: {
      "kasir-branch": {
        title: "Cashier Branch",
        category: "Shift Settings",
        what: "Selects which store branch processes the current cashier transaction (Room 330 or Room 281).",
        source: "Store branches (room330 / room281). Switching branch reloads branch stock and selects that branch's default cash account.",
        purpose: "Ensures phones, accessories, and cash entries are deducted from and posted to the right branch (switching clears the cart).",
      },
      "kasir-imei-scanner": {
        title: "Scan IMEI to Cart",
        category: "Quick Input",
        what: "Camera barcode/IMEI scanner button that adds an available unit straight into the cart.",
        source: "Scanned code matches /admin/units by IMEI 1, IMEI 2, or serial number available at the active branch.",
        purpose: "Speeds up checkout without manually typing 15-digit IMEIs and prevents picking the wrong physical unit.",
      },
      "kasir-unit-picker": {
        title: "Available IMEI Units",
        category: "POS Catalog",
        what: "Searchable list of physical phones/devices ready to sell at the active branch.",
        source: "product_units with status available at the chosen branch, showing price, IMEI, storage, color, battery health, and cosmetic grade.",
        purpose: "Search by IMEI/serial/model and click once to add a unit into the transaction cart.",
      },
      "kasir-accessories": {
        title: "Accessories & Non-IMEI",
        category: "POS Catalog",
        what: "Non-serialized items (cases, cables, chargers, screen protectors, etc.) with branch stock counts.",
        source: "Products with is_serialized = false and branch stock columns (stock_room330 / stock_room281).",
        purpose: "Add accessories to the cart with quantity > 1 as long as branch stock allows.",
      },
      "kasir-customer": {
        title: "Customer & Quick Add",
        category: "Transaction Cart",
        what: "Selects the buyer for this invoice, with a (+) button to register a new customer on the spot.",
        source: "Customer records from /admin/customers. Can stay Walk-in / General for standard paid sales.",
        purpose: "Attaches customer details to the receipt/sales history, and is required for Store Installment plans.",
      },
      "kasir-cart-items": {
        title: "Cart Items & Price Adjustment",
        category: "Transaction Cart",
        what: "List of items in the current invoice with inline price, quantity, and warranty controls.",
        source: "Populated from clicking items on the left or scanning IMEI barcodes.",
        purpose: "Adjust selling price (NT$) after negotiation, set accessory Qty, configure Warranty (days), or remove items.",
      },
      "kasir-trade-in": {
        title: "Trade-In (Customer's Old Device)",
        category: "Transaction Cart",
        what: "Accepts a customer's old phone as a trade-in credit (or cash payout on downgrade).",
        source: "IMEI input (with TAC auto-lookup), catalog model selector (+ New Product if needed), agreed value, and unit condition chips.",
        purpose: "Deducts trade-in value from the bill and registers the traded-in phone into inventory (status available) at that cost. On downgrade (trade-in > purchase), calculates cash payout to buyer.",
      },
      "kasir-payment": {
        title: "Discount, Payment Scheme & Cash Account",
        category: "Payment",
        what: "Controls invoice discount, payment scheme (Full Payment vs Store Installment with DP/Tenor/Admin Fee), payment method, and cash/bank account.",
        source: "Active cash, bank, and e-wallet accounts from /admin/accounts with live balances.",
        purpose: "Determines which ledger account receives funds (or pays out on downgrade) and creates an InstallmentPlan schedule when installment is chosen.",
      },
      "kasir-totals": {
        title: "Payment Total Summary",
        category: "Payment",
        what: "Real-time calculation of Subtotal, Discount, Trade-In credit, and Total Due / Down Payment / Downgrade Payout.",
        source: "Computed live from cart items: (Subtotal − Discount) − Trade-In Value.",
        purpose: "Final amount verification before executing checkout.",
      },
      "kasir-checkout-btn": {
        title: "Checkout & Print Receipt",
        category: "Finalize Transaction",
        what: "Submits the transaction atomically to the backend and opens the receipt dialog.",
        source: "Sends cart, customer, trade-in, installment, discount, and account payload to POST /admin/pos/checkout.",
        purpose: "Generates INV-YYYYMMDD-XXXX, marks sold units, posts double-entry accounting journals automatically, and opens Thermal/A4/PDF/WhatsApp receipt printing.",
      },
    },
  },
  "zh-TW": {
    pageTitle: "收銀台 (POS)",
    steps: {
      "kasir-branch": {
        title: "收銀分店",
        category: "班別設定",
        what: "選擇目前結帳交易所在的門市分店（Room 330 或 Room 281）。",
        source: "門市分店清單（room330 / room281）。切換分店會自動載入該店庫存並選取預設現金帳戶。",
        purpose: "確保手機、配件庫存與現金進出都記在正確的分店帳上（切換分店會清空購物車）。",
      },
      "kasir-imei-scanner": {
        title: "掃描 IMEI 加入購物車",
        category: "快速輸入",
        what: "使用裝置相機掃描條碼／IMEI，直接將可售機台加入購物車。",
        source: "掃描結果會直接比對 /admin/units 中目前分店可售的 IMEI 1、IMEI 2 或序號。",
        purpose: "不需手動輸入 15 碼 IMEI 即可快速結帳，也能避免拿錯同型號實體機。",
      },
      "kasir-unit-picker": {
        title: "可售 IMEI 機台清單",
        category: "POS 商品",
        what: "目前分店可售手機／裝置的搜尋與選擇列表。",
        source: "取自該分店 status = available 的 product_units，顯示售價、IMEI、容量、顏色、電池健康度與外觀等級。",
        purpose: "透過關鍵字搜尋並點擊一下即可將機台加入右側購物車。",
      },
      "kasir-accessories": {
        title: "配件與非序號商品",
        category: "POS 商品",
        what: "無 IMEI 序號的周邊配件（保護殼、線材、充電器、保護貼等）及分店剩餘庫存。",
        source: "非序號商品（is_serialized = false）及其分店庫存欄位。",
        purpose: "在分店庫存允許範圍內加入多個數量 (Qty) 的配件進行結帳。",
      },
      "kasir-customer": {
        title: "顧客選擇與快速建檔",
        category: "交易購物車",
        what: "選擇本筆交易的顧客，或點擊 (+) 立即新增顧客資料而不離開收銀台。",
        source: "來自 /admin/customers；一般現金交易可保留為散客 (Walk-in)。",
        purpose: "於收據與銷售紀錄保留顧客資料；若使用店內分期付款則為必填。",
      },
      "kasir-cart-items": {
        title: "購物車明細與價格調整",
        category: "交易購物車",
        what: "列出本張發票的所有商品，並可即時修改售價、數量與保固天數。",
        source: "來自左側點擊加入的商品或相機掃描結果。",
        purpose: "依議價調整單價 (NT$)、調整配件數量、設定門市保固天數或移除項目。",
      },
      "kasir-trade-in": {
        title: "舊換新（顧客舊機折抵）",
        category: "交易購物車",
        what: "受理顧客舊機回收折抵消費金額（若舊機估價高於購買金額則為降級找現）。",
        source: "輸入 IMEI（支援 TAC 自動查詢）、選擇型號主檔（或立即建立新商品）、估價折抵與機況標籤。",
        purpose: "自動折抵帳單並將舊機以估價成本入庫為 available；若發生降級折現，會自動計算需退還買家的現金差額。",
      },
      "kasir-payment": {
        title: "折扣、付款方案與帳戶",
        category: "付款設定",
        what: "設定折扣、付款方式（全額付清或店內分期含頭期款／期數／手續費）、收款方式及對應現金銀行帳戶。",
        source: "取自 /admin/accounts 的現金、銀行與電子錢包帳戶及即時餘額。",
        purpose: "決定入帳（或降級找現出帳）的會計帳戶，選擇分期時自動建立分期應收明細。",
      },
      "kasir-totals": {
        title: "結帳金額摘要",
        category: "付款設定",
        what: "即時試算小計、折扣、舊換新折抵與實付總額／頭期款／降級應退差額。",
        source: "即時公式：（小計 − 折扣）− 舊換新折抵。",
        purpose: "結帳前最後核對實際應收或應退金額。",
      },
      "kasir-checkout-btn": {
        title: "結帳並開立收據",
        category: "完成交易",
        what: "將整筆交易送交後端原子化寫入資料庫並開啟收據列印視窗。",
        source: "送出完整購物車、顧客、舊換新、分期與帳戶資料至 POST /admin/pos/checkout。",
        purpose: "產生 INV-YYYYMMDD-XXXX 發票號碼、更新機台為已售、自動過帳雙式會計分錄，並開啟熱感應 80mm／A4／PDF／WhatsApp 收據。",
      },
    },
  },
  vi: {
    pageTitle: "Thu ngân (POS)",
    steps: {
      "kasir-branch": {
        title: "Chi nhánh Thu ngân",
        category: "Thiết lập Ca",
        what: "Chọn chi nhánh đang thực hiện giao dịch bán hàng (Room 330 hoặc Room 281).",
        source: "Danh sách chi nhánh (room330 / room281). Đổi chi nhánh sẽ tải lại tồn kho và chọn quỹ tiền mặc định tương ứng.",
        purpose: "Đảm bảo trừ đúng kho và hạch toán đúng quỹ tiền của chi nhánh (đổi chi nhánh sẽ xóa giỏ hàng hiện tại).",
      },
      "kasir-imei-scanner": {
        title: "Quét IMEI vào Giỏ",
        category: "Nhập nhanh",
        what: "Nút quét mã vạch/IMEI bằng camera để đưa máy sẵn bán vào ngay giỏ hàng.",
        source: "Mã quét được đối chiếu trực tiếp với /admin/units theo IMEI 1, IMEI 2 hoặc serial tại chi nhánh đang chọn.",
        purpose: "Tăng tốc độ thanh toán, không cần gõ 15 số IMEI và tránh nhầm lẫn máy vật lý.",
      },
      "kasir-unit-picker": {
        title: "Danh sách Máy IMEI Sẵn bán",
        category: "Danh mục POS",
        what: "Khung tìm kiếm và chọn máy điện thoại/thiết bị sẵn sàng bán tại chi nhánh đang chọn.",
        source: "Dữ liệu product_units trạng thái available tại chi nhánh, kèm giá bán, IMEI, dung lượng, màu sắc, pin và ngoại hình.",
        purpose: "Tìm nhanh theo IMEI/tên máy và nhấn 1 lần để đưa vào giỏ giao dịch.",
      },
      "kasir-accessories": {
        title: "Phụ kiện & Hàng không IMEI",
        category: "Danh mục POS",
        what: "Các sản phẩm không quản lý theo IMEI (ốp lưng, cáp, sạc, kính cường lực...) kèm tồn kho chi nhánh.",
        source: "Sản phẩm có is_serialized = false và số tồn của chi nhánh hiện tại.",
        purpose: "Thêm phụ kiện với số lượng (Qty) lớn hơn 1 miễn không vượt quá tồn kho chi nhánh.",
      },
      "kasir-customer": {
        title: "Khách hàng & Thêm nhanh",
        category: "Giỏ hàng",
        what: "Chọn khách hàng cho hóa đơn hoặc bấm (+) để tạo nhanh khách mới mà không rời màn hình thu ngân.",
        source: "Dữ liệu từ /admin/customers; giao dịch tiền mặt thường có thể để Khách lẻ.",
        purpose: "Lưu thông tin khách trên hóa đơn/lịch sử bán, và bắt buộc chọn khi bán Trả góp cửa hàng.",
      },
      "kasir-cart-items": {
        title: "Sản phẩm trong Giỏ & Chỉnh giá",
        category: "Giỏ hàng",
        what: "Danh sách mặt hàng trong một hóa đơn với ô chỉnh giá, số lượng và ngày bảo hành.",
        source: "Được thêm từ danh sách bên trái hoặc quét camera IMEI.",
        purpose: "Điều chỉnh giá bán (NT$) nếu thương lượng, chỉnh SL phụ kiện, chỉnh ngày bảo hành hoặc xóa món.",
      },
      "kasir-trade-in": {
        title: "Thu cũ đổi mới (Trade-In)",
        category: "Giỏ hàng",
        what: "Nhận máy cũ của khách để trừ vào tiền mua máy mới (hoặc chi tiền chênh lệch nếu khách hạ đời).",
        source: "Nhập IMEI (hỗ trợ tra cứu TAC), chọn dòng máy (+ Sản phẩm mới nếu chưa có), giá thu và tình trạng máy.",
        purpose: "Tự động khấu trừ hóa đơn và đưa máy cũ vào kho (available) với giá vốn bằng giá thu. Nếu giá thu > tiền mua (hạ đời), hệ thống tự tính tiền chi trả khách.",
      },
      "kasir-payment": {
        title: "Giảm giá, Hình thức & Quỹ tiền",
        category: "Thanh toán",
        what: "Cài đặt giảm giá, hình thức (Thanh toán đủ hoặc Trả góp kèm Trả trước/Kỳ hạn/Phí), phương thức và tài khoản quỹ.",
        source: "Danh sách tài khoản tiền mặt/ngân hàng/ví điện tử từ /admin/accounts kèm số dư thực tế.",
        purpose: "Xác định tài khoản nhận tiền (hoặc chi chênh lệch hạ đời) và tự tạo lịch trả góp nếu chọn Trả góp.",
      },
      "kasir-totals": {
        title: "Tổng hợp Thanh toán",
        category: "Thanh toán",
        what: "Tính toán tự động Tạm tính, Giảm giá, Khấu trừ Trade-In và Tổng cần thu / Trả trước / Chênh lệch hạ đời.",
        source: "Tính trực tiếp: (Tạm tính − Giảm giá) − Giá trị Trade-In.",
        purpose: "Kiểm tra số tiền cuối cùng trước khi nhấn thanh toán.",
      },
      "kasir-checkout-btn": {
        title: "Thanh toán & In hóa đơn",
        category: "Hoàn tất giao dịch",
        what: "Gửi giao dịch lên máy chủ và mở hộp thoại in/tải hóa đơn.",
        source: "Gửi toàn bộ giỏ hàng, khách, trade-in, trả góp và tài khoản tới POST /admin/pos/checkout.",
        purpose: "Tạo số hóa đơn INV-YYYYMMDD-XXXX, chuyển máy sang trạng thái đã bán, tự hạch toán bút toán kép và mở dialog in Thermal/A4/PDF/WhatsApp.",
      },
    },
  },
  th: {
    pageTitle: "แคชเชียร์ (POS)",
    steps: {
      "kasir-branch": {
        title: "สาขาแคชเชียร์",
        category: "ตั้งค่ากะ",
        what: "เลือกสาขาของร้านที่กำลังทำรายการขาย (Room 330 หรือ Room 281)",
        source: "รายชื่อสาขา (room330 / room281) เมื่อเปลี่ยนสาขา ระบบจะโหลดสต็อกและบัญชีเงินสดเริ่มต้นของสาขานั้น",
        purpose: "เพื่อให้การตัดสต็อกมือถือ/อุปกรณ์เสริม และการลงบัญชีเงินสดตรงตามสาขาที่ขายจริง (การเปลี่ยนสาขาจะล้างตะกร้า)",
      },
      "kasir-imei-scanner": {
        title: "สแกน IMEI ลงตะกร้า",
        category: "ป้อนข้อมูลด่วน",
        what: "ปุ่มสแกนบาร์โค้ด/IMEI ด้วยกล้องเพื่อเพิ่มเครื่องพร้อมขายลงในตะกร้าทันที",
        source: "รหัสที่สแกนจะถูกค้นหาใน /admin/units ตาม IMEI 1, IMEI 2 หรือซีเรียลที่พร้อมขายในสาขาปัจจุบัน",
        purpose: "ช่วยให้คิดเงินรวดเร็วโดยไม่ต้องพิมพ์ IMEI 15 หลักเอง และป้องกันการหยิบเครื่องผิด",
      },
      "kasir-unit-picker": {
        title: "รายการเครื่อง IMEI พร้อมขาย",
        category: "แค็ตตาล็อก POS",
        what: "ช่องค้นหาและรายการเครื่องมือถือ/อุปกรณ์ที่พร้อมขายในสาขาที่เลือก",
        source: "ข้อมูล product_units สถานะ available ในสาขาปัจจุบัน แสดงราคา IMEI ความจุ สี สุขภาพแบต และเกรดสภาพ",
        purpose: "ค้นหาด้วย IMEI/ซีเรียล/ชื่อรุ่น แล้วคลิก 1 ครั้งเพื่อเพิ่มลงตะกร้าขาย",
      },
      "kasir-accessories": {
        title: "อุปกรณ์เสริม & สินค้าไม่มี IMEI",
        category: "แค็ตตาล็อก POS",
        what: "สินค้าที่ไม่ได้ระบุ IMEI (เคส สายชาร์จ หัวชาร์จ ฟิล์ม ฯลฯ) พร้อมยอดคงเหลือในสาขา",
        source: "สินค้าที่ตั้งค่า is_serialized = false และจำนวนสต็อกของสาขาปัจจุบัน",
        purpose: "เพิ่มอุปกรณ์เสริมลงตะกร้าได้มากกว่า 1 ชิ้นตามสต็อกที่มีอยู่ในสาขา",
      },
      "kasir-customer": {
        title: "ลูกค้า & เพิ่มลูกค้าด่วน",
        category: "ตะกร้าทำรายการ",
        what: "เลือกข้อมูลลูกค้าสำหรับบิลนี้ พร้อมปุ่ม (+) สำหรับเพิ่มลูกค้าใหม่ทันทีโดยไม่ต้องออกจากหน้าแคชเชียร์",
        source: "ข้อมูลจาก /admin/customers สำหรับลูกค้าทั่วไปที่จ่ายเต็มจำนวนสามารถเว้นเป็น Walk-in ได้",
        purpose: "บันทึกประวัติลูกค้าในใบเสร็จและประวัติขาย และจำเป็นต้องเลือกเมื่อขายแบบผ่อนชำระกับร้าน",
      },
      "kasir-cart-items": {
        title: "รายการในตะกร้า & ปรับราคา",
        category: "ตะกร้าทำรายการ",
        what: "รายการสินค้าที่จะคิดเงินในบิลเดียว พร้อมช่องปรับราคา จำนวน และวันรับประกัน",
        source: "เพิ่มจากการคลิกรายการด้านซ้ายหรือการสแกนกล้อง IMEI",
        purpose: "ปรับราคาขาย (NT$) เมื่อมีต่อรอง ปรับจำนวนอุปกรณ์เสริม กำหนดวันรับประกัน หรือลบรายการ",
      },
      "kasir-trade-in": {
        title: "เทิร์นเครื่องเก่า (Trade-In)",
        category: "ตะกร้าทำรายการ",
        what: "รับเทิร์นมือถือเก่าของลูกค้ามาหักเป็นส่วนลด (หรือจ่ายส่วนต่างคืนลูกค้ากรณีเทิร์นดาวน์เกรด)",
        source: "กรอก IMEI (รองรับค้นหา TAC), เลือกรุ่นสินค้า (+ สินค้าใหม่), ราคาประเมิน และสภาพเครื่องเข้า",
        purpose: "หักยอดบิลและนำเครื่องเก่าเข้าสต็อก (available) ด้วยต้นทุนเท่าราคาประเมินอัตโนมัติ หากราคาเทิร์นสูงกว่ายอดซื้อ (ดาวน์เกรด) ระบบจะคำนวณเงินทอน/จ่ายคืนลูกค้าให้อัตโนมัติ",
      },
      "kasir-payment": {
        title: "ส่วนลด รูปแบบชำระ & บัญชีเงินสด",
        category: "การชำระเงิน",
        what: "กำหนดส่วนลด รูปแบบการชำระ (จ่ายเต็มจำนวน หรือ ผ่อนชำระกับร้าน พร้อมเงินดาวน์/งวด/ค่าธรรมเนียม) วิธีชำระ และบัญชีรับ/จ่าย",
        source: "บัญชีเงินสด ธนาคาร และกระเป๋าเงินอิเล็กทรอนิกส์จาก /admin/accounts พร้อมยอดคงเหลือปัจจุบัน",
        purpose: "กำหนดบัญชีที่รับเงินเข้า (หรือจ่ายส่วนต่างกรณีดาวน์เกรด) และสร้างตารางผ่อนชำระอัตโนมัติหากเลือกผ่อนชำระ",
      },
      "kasir-totals": {
        title: "สรุปยอดชำระ",
        category: "การชำระเงิน",
        what: "คำนวณยอดรวมย่อย ส่วนลด หักเทิร์น และยอดต้องชำระ / เงินดาวน์ / ส่วนต่างที่ร้านจ่ายคืนลูกค้าแบบเรียลไทม์",
        source: "คำนวณจากตะกร้า: (ยอดรวมย่อย − ส่วนลด) − ราคาประเมินเทิร์น",
        purpose: "ตรวจสอบยอดเงินสุดท้ายให้ถูกต้องก่อนกดยืนยันการขาย",
      },
      "kasir-checkout-btn": {
        title: "ยืนยันการขาย & พิมพ์ใบเสร็จ",
        category: "ปิดการขาย",
        what: "ส่งข้อมูลการขายไปยังเซิร์ฟเวอร์แบบครบชุดและเปิดหน้าต่างใบเสร็จทันที",
        source: "ส่งข้อมูลตะกร้า ลูกค้า เทิร์น ผ่อนชำระ ส่วนลด และบัญชีไปยัง POST /admin/pos/checkout",
        purpose: "ออกเลขที่บิล INV-YYYYMMDD-XXXX เปลี่ยนสถานะเครื่องเป็นขายแล้ว ลงบัญชีคู่อัตโนมัติ และเปิดหน้าต่างพิมพ์ใบเสร็จ Thermal 80mm / A4 / PDF / WhatsApp",
      },
    },
  },
};

export function getKasirTour(locale: Locale): PageTourConfig {
  if (locale === "id") return kasirTour;
  const localized = TRANSLATIONS[locale];
  return {
    ...kasirTour,
    pageTitle: localized.pageTitle,
    steps: kasirTour.steps.map((step) => ({
      ...step,
      ...(localized.steps[step.id] ?? {}),
    })),
  };
}
