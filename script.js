// إعداد اتصال الموقع بمشروع Supabase
const SUPABASE_URL = "https://dvmgaanyxjkzevjiljip.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_UVTrhOZfE5WBAwSvEDN9rw_EP-nTJlW";
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

let availableRooms = [];

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}

function formatPrice(value) {
  return Number(value).toLocaleString("ar-DZ") + " دج";
}

async function loadRooms() {
  const grid = document.getElementById("roomGrid");
  const roomSelect = document.getElementById("bookingRoom");
  const { data, error } = await supabaseClient
    .from("rooms")
    .select("id,name,description,price_per_night,max_guests,image_url,is_active")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) {
    grid.innerHTML = '<p class="empty-message">تعذر تحميل الغرف حالياً. يرجى المحاولة لاحقاً.</p>';
    roomSelect.innerHTML = '<option value="">تعذر تحميل الغرف</option>';
    document.getElementById("bookingSubmit").disabled = true;
    document.getElementById("bookingMessage").textContent = "تعذر الاتصال ببيانات الغرف. يرجى المحاولة لاحقاً.";
    console.error("Rooms load error:", error);
    return;
  }

  availableRooms = data || [];
  if (!availableRooms.length) {
    grid.innerHTML = '<p class="empty-message">لا توجد غرف متاحة للحجز حالياً.</p>';
    roomSelect.innerHTML = '<option value="">لا توجد غرف متاحة</option>';
    document.getElementById("bookingSubmit").disabled = true;
    return;
  }

  roomSelect.innerHTML = '<option value="">اختر الغرفة</option>' + availableRooms.map(room =>
    '<option value="' + escapeHTML(room.id) + '">' +
    escapeHTML(room.name) + ' — ' + formatPrice(room.price_per_night) + ' لليلة</option>'
  ).join("");

  grid.innerHTML = availableRooms.map(room => `
    <article class="room-card">
      <img src="${escapeHTML(room.image_url || "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1000&q=85")}" alt="${escapeHTML(room.name)}">
      <div class="room-card-body">
        <h3>${escapeHTML(room.name)}</h3>
        <p>${escapeHTML(room.description || "")}</p>
        <div class="room-meta">
          <span>حتى ${Number(room.max_guests)} أشخاص</span>
          <b>${formatPrice(room.price_per_night)} / ليلة</b>
          <button type="button" data-room-id="${escapeHTML(room.id)}">اطلب الحجز ←</button>
        </div>
      </div>
    </article>
  `).join("");

  grid.querySelectorAll("[data-room-id]").forEach(button => {
    button.addEventListener("click", () => {
      roomSelect.value = button.dataset.roomId;
      document.getElementById("booking").scrollIntoView({ behavior: "smooth" });
    });
  });
}

// قائمة الهاتف
const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");
if (menuToggle && mainNav) {
  menuToggle.addEventListener("click", () => mainNav.classList.toggle("open"));
}
document.querySelectorAll("#mainNav a").forEach(link => {
  link.addEventListener("click", () => mainNav.classList.remove("open"));
});

// إرسال الحجز إلى وظيفة قاعدة البيانات؛ السعر يُحسب داخل Supabase
const bookingForm = document.getElementById("bookingForm");
if (bookingForm) {
  bookingForm.addEventListener("submit", async event => {
    event.preventDefault();
    const message = document.getElementById("bookingMessage");
    const submitButton = document.getElementById("bookingSubmit");
    const formData = new FormData(bookingForm);
    const selectedRoom = availableRooms.find(room => room.id === formData.get("room_id"));

    const arrival = formData.get("arrival");
    const departure = formData.get("departure");
    if (!selectedRoom) {
      message.textContent = "يرجى اختيار غرفة متاحة.";
      return;
    }
    if (departure <= arrival) {
      message.textContent = "يرجى اختيار تاريخ مغادرة بعد تاريخ الوصول.";
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "جارٍ إرسال طلبك...";
    message.textContent = "يرجى الانتظار، يتم تسجيل طلب الحجز.";

    const { data, error } = await supabaseClient.rpc("create_hotel_booking", {
      p_room_id: selectedRoom.id,
      p_guest_name: String(formData.get("guest")).trim(),
      p_phone: String(formData.get("phone")).trim(),
      p_email: String(formData.get("email") || "").trim() || null,
      p_check_in: arrival,
      p_check_out: departure,
      p_guests: Number(formData.get("guests"))
    });

    submitButton.disabled = false;
    submitButton.textContent = "إرسال طلب الحجز";

    if (error) {
      console.error("Booking error:", error);
      message.textContent = "لم نتمكن من تسجيل الحجز: " + error.message;
      return;
    }

    const booking = Array.isArray(data) ? data[0] : data;
    if (!booking || !booking.booking_id || !booking.receipt_token) {
      message.textContent = "تم إرسال الطلب لكن لم نستلم بيانات التأكيد. يرجى التواصل مع الفندق.";
      return;
    }

    // حفظ رمز الوصول محلياً لهذه الجلسة فقط لاستخدامه في خطوة رفع الوصل لاحقاً
    sessionStorage.setItem("elitePendingBooking", JSON.stringify({
      bookingId: booking.booking_id,
      receiptToken: booking.receipt_token
    }));

    message.textContent =
      "تم تسجيل طلبك بنجاح. المبلغ الإجمالي: " + formatPrice(booking.total_amount) +
      ". أرفق وصل الدفع لإكمال الطلب.";
    bookingForm.reset();
    const receiptSection = document.getElementById("receiptUploadSection");
    if (receiptSection) {
      receiptSection.hidden = false;
      receiptSection.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });
}

// استعادة خطوة رفع الوصل إذا أعاد الزائر تحميل الصفحة بعد الحجز
function revealReceiptUpload() {
  const saved = sessionStorage.getItem("elitePendingBooking");
  const section = document.getElementById("receiptUploadSection");
  if (saved && section) section.hidden = false;
}
revealReceiptUpload();

// رفع وصل الدفع الخاص بالحجز الحالي
const receiptForm = document.getElementById("receiptForm");
if (receiptForm) {
  receiptForm.addEventListener("submit", async event => {
    event.preventDefault();
    const status = document.getElementById("receiptMessage");
    const submit = document.getElementById("receiptSubmit");
    const fileInput = document.getElementById("paymentReceipt");
    const file = fileInput.files && fileInput.files[0];

    let pending;
    try {
      pending = JSON.parse(sessionStorage.getItem("elitePendingBooking") || "null");
    } catch (_) {
      pending = null;
    }

    if (!pending || !pending.receiptToken) {
      status.textContent = "لم نعثر على حجز قيد الدفع في هذه الجلسة. يرجى إرسال طلب الحجز من جديد.";
      return;
    }
    if (!file) {
      status.textContent = "يرجى اختيار صورة وصل الدفع.";
      return;
    }
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      status.textContent = "الصيغ المسموحة: JPG أو PNG أو WEBP.";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      status.textContent = "حجم الصورة يجب ألا يتجاوز 5 ميغابايت.";
      return;
    }

    const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
    const receiptPath = pending.receiptToken + "/" + crypto.randomUUID() + "." + extension;
    submit.disabled = true;
    submit.textContent = "جارٍ رفع الوصل...";
    status.textContent = "يرجى الانتظار، يتم رفع صورة الوصل بأمان.";

    const { error: uploadError } = await supabaseClient.storage
      .from("hotel-payment-receipts")
      .upload(receiptPath, file, { contentType: file.type, upsert: false });

    if (uploadError) {
      console.error("Receipt upload error:", uploadError);
      status.textContent = "تعذر رفع الوصل: " + uploadError.message;
      submit.disabled = false;
      submit.textContent = "إرسال وصل الدفع";
      return;
    }

    status.textContent = "تم رفع الصورة. جارٍ تسجيل عملية الدفع...";
    const { data: paymentId, error: paymentError } = await supabaseClient.rpc("submit_hotel_payment", {
      p_receipt_token: pending.receiptToken,
      p_receipt_path: receiptPath
    });

    submit.disabled = false;
    submit.textContent = "إرسال وصل الدفع";

    if (paymentError) {
      console.error("Payment submission error:", paymentError);
      status.textContent = "تم رفع الصورة لكن تعذر تسجيل الدفع: " + paymentError.message +
        ". لا تعاود الحجز؛ تواصل مع الفندق واحتفظ بهذه الصفحة.";
      return;
    }

    status.textContent = "تم استلام وصل الدفع بنجاح. سيقوم الفندق بمراجعته وتأكيد الحجز.";
    receiptForm.reset();
    sessionStorage.removeItem("elitePendingBooking");
    document.getElementById("receiptUploadSection").hidden = true;
  });
}

const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();

loadRooms();
