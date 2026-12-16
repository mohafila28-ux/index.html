
const defaultRooms = [
  {
    id: 1,
    name: "الغرفة الكلاسيكية",
    desc: "مساحة مريحة بإضاءة هادئة وتجهيزات أساسية لإقامة ممتعة.",
    price: "ابتداءً من 8,000 دج",
    capacity: "شخصان",
    image: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1000&q=85"
  },
  {
    id: 2,
    name: "الجناح التنفيذي",
    desc: "مساحة أوسع بتفاصيل أنيقة تناسب الإقامات المميزة ورحلات العمل.",
    price: "ابتداءً من 14,000 دج",
    capacity: "شخصان",
    image: "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1000&q=85"
  },
  {
    id: 3,
    name: "الجناح العائلي",
    desc: "خيار عملي للعائلة، يجمع الراحة والخصوصية في مساحة واحدة.",
    price: "ابتداءً من 18,000 دج",
    capacity: "4 أشخاص",
    image: "https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1000&q=85"
  }
];

// جلب الغرف المحفوظة
function getRooms() {
  try {
    return JSON.parse(localStorage.getItem("eliteRooms")) || defaultRooms;
  } catch {
    return defaultRooms;
  }
}

// حماية النصوص المعروضة
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

// عرض الغرف
function renderRooms() {
  const grid = document.getElementById("roomGrid");

  if (!grid) return;

  grid.innerHTML = getRooms().map(room => `
    <article class="room-card">

      <img
        src="${escapeHTML(room.image)}"
        alt="${escapeHTML(room.name)}"
      >

      <div class="room-card-body">

        <h3>${escapeHTML(room.name)}</h3>

        <p>${escapeHTML(room.desc)}</p>

        <div class="room-meta">

          <span>${escapeHTML(room.capacity)}</span>

          <b>${escapeHTML(room.price)}</b>

          <button
            type="button"
            onclick="document.getElementById('booking').scrollIntoView({behavior:'smooth'})"
          >
            اطلب الحجز ←
          </button>

        </div>

      </div>
    </article>
  `).join("");
}

// قائمة الهاتف
const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");

if (menuToggle && mainNav) {
  menuToggle.addEventListener("click", () => {
    mainNav.classList.toggle("open");
  });
}

document.querySelectorAll("#mainNav a").forEach(link => {
  link.addEventListener("click", () => {
    mainNav.classList.remove("open");
  });
});

// نموذج طلب الحجز
const bookingForm = document.getElementById("bookingForm");

if (bookingForm) {

  bookingForm.addEventListener("submit", event => {

    event.preventDefault();

    const data = Object.fromEntries(
      new FormData(bookingForm).entries()
    );

    const arrival = new Date(data.arrival + "T00:00:00");
    const departure = new Date(data.departure + "T00:00:00");

    const message = document.getElementById("bookingMessage");

    if (departure <= arrival) {
      message.textContent =
        "يرجى اختيار تاريخ مغادرة بعد تاريخ الوصول.";
      return;
    }

    // حفظ الطلب في المتصفح للتجربة
    const bookings = JSON.parse(
      localStorage.getItem("eliteBookings") || "[]"
    );

    bookings.push({
      ...data,
      createdAt: new Date().toISOString(),
      status: "طلب جديد"
    });

    localStorage.setItem(
      "eliteBookings",
      JSON.stringify(bookings)
    );

    // رسالة واتساب
    const whatsappNumber = "213000000000";

    const whatsappMessage =
      `السلام عليكم، أريد الاستفسار عن حجز في فندق النخبة.\n` +
      `الاسم: ${data.guest}\n` +
      `الوصول: ${data.arrival}\n` +
      `المغادرة: ${data.departure}\n` +
      `عدد الأشخاص: ${data.guests}`;

    const whatsappURL =
      `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappMessage)}`;

    message.textContent =
      "تم تسجيل الطلب التجريبي. سيتم فتح واتساب لإرساله للفندق.";

    window.open(whatsappURL, "_blank");

  });
}

// السنة الحالية
const year = document.getElementById("year");

if (year) {
  year.textContent = new Date().getFullYear();
}

// تشغيل الموقع
renderRooms();
