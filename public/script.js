// Cek status login saat halaman dimuat
document.addEventListener("DOMContentLoaded", () => {
  checkSession();

  // Cek apakah kita berada di halaman Toko (toko.html)
  if (document.getElementById("product-list")) {
    loadProducts("Semua Item");
  }

  // Cek apakah kita di halaman Testimoni
  if (document.getElementById("testi-list")) {
    loadTestimonials();
  }
});

// --- FUNGSI AUTH ---

// Register
const formReg = document.getElementById("form-register");
if (formReg) {
  formReg.addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = document.getElementById("reg-user").value;
    const password = document.getElementById("reg-pass").value;
    const security_question = document.getElementById("reg-question").value;
    const security_answer = document.getElementById("reg-answer").value;

    const res = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username,
        password,
        security_question,
        security_answer,
      }),
    });
    const data = await res.json();
    if (data.error) alert(data.error);
    else {
      alert("Berhasil Daftar! Silahkan Login.");
      window.location.href = "login.html";
    }
  });
}

// Login
const formLog = document.getElementById("form-login");
if (formLog) {
  formLog.addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = document.getElementById("log-user").value;
    const password = document.getElementById("log-pass").value;

    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json();
    if (data.error) alert(data.error);
    else {
      window.location.href = "index.html"; // Redirect ke Beranda setelah login
    }
  });
}

// Cek Sesi User & Update Navigasi
async function checkSession() {
  const res = await fetch("/api/check-session");
  const data = await res.json();
  const navLinks = document.getElementById("nav-links");

  if (!navLinks) return;

  if (data.loggedIn) {
    // Navigasi TAMPIL jika SUDAH LOGIN
    let links = `
            <a href="index.html">Beranda</a>
            <a href="toko.html">Seal BOD</a>
            <a href="keranjang.html">🛒 Keranjang</a> 
            <a href="testi.html">Testimoni</a>
        `;

    if (data.username === "admin") {
      links += `<a href="admin.html" style="color:gold; font-weight:bold;">Admin</a>`;
    }

    links += `
            <span style="color:var(--blue-main); font-weight:bold; margin-left:15px;">Hi, ${data.username}</span>
            <a href="#" onclick="logout()" style="color:red;">Logout</a>
        `;
    navLinks.innerHTML = links;
  } else {
    // Navigasi TAMPIL jika BELUM LOGIN
    navLinks.innerHTML = `
            <a href="index.html">Beranda</a>
            <a href="toko.html">Seal BOD</a>
            <a href="testi.html">Testimoni</a>
            <a href="login.html">Login</a>
            <a href="register.html">Daftar</a>
        `;
  }
}

async function logout() {
  if (confirm("Apakah anda yakin ingin logout?")) {
    await fetch("/api/logout");
    window.location.href = "index.html";
  }
}

// --- FUNGSI PRODUK & ORDER ---

async function loadMyOrders() {
  const res = await fetch("/api/my-orders");
  const orders = await res.json();
  const list = document.getElementById("cart-list");

  if (!list) return;
  if (orders.length === 0) {
    list.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:20px;">Belum ada pesanan.</td></tr>`;
    return;
  }

  list.innerHTML = orders
    .map(
      (o) => `
        <tr style="border-bottom: 1px solid #eee;">
            <td style="padding: 15px;"><strong>${o.product_name}</strong></td>
            <td style="padding: 15px;">Rp ${o.price.toLocaleString(
              "id-ID"
            )}</td>
            <td style="padding: 15px;">${o.date}</td>
            <td style="padding: 15px;"><span style="background:#dcfce7; color:#166534; padding:4px 8px; border-radius:5px; font-size:12px;">${
              o.status
            }</span></td>
        </tr>
    `
    )
    .join("");
}

async function loadProducts(category = "Semua Item") {
  // Menambahkan default value
  const list = document.getElementById("product-list");
  if (!list) return;
  list.innerHTML = "<p>Memuat item...</p>";

  // Mengirim kategori ke API
  const res = await fetch(`/api/products?category=${category}`);
  const products = await res.json();

  list.innerHTML = "";
  if (products.length === 0) {
    list.innerHTML = "<p>Belum ada produk di kategori ini.</p>";
    return;
  }

  products.forEach((p) => {
    list.innerHTML += `
        <div class="card">
            <img src="${p.image || "/uploads/default.jpg"}" 
                 alt="${p.name}" 
                 onclick="zoomImage(this.src, '${p.name}')" 
                 style="cursor: zoom-in;">
            
            <div class="card-content">
                <div class="card-title" style="font-weight:bold; font-size:1.1rem; margin-bottom:5px;">${
                  p.name
                }</div>
                <div class="card-desc" style="font-size:0.9rem; color:var(--text-gray); margin-bottom:10px;">${
                  p.description
                }</div>
                <div style="display:flex; justify-content:space-between; align-items:center; margin-top:15px;">
                    <div style="font-weight:bold; color:var(--blue-main);">Rp ${p.price.toLocaleString(
                      "id-ID"
                    )}</div>
                    <button class="btn-pesan" onclick="orderProduct(${
                      p.id
                    })">🛒 Pesan</button>
                </div>
            </div>
        </div>`;
  });
}

async function orderProduct(id) {
  const res = await fetch("/api/order", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ product_id: id }), // ID ini harus sesuai dengan ID di tabel products
  });

  const data = await res.json();
  if (data.error) {
    alert("Login dulu ya!");
    window.location.href = "login.html";
  } else {
    alert("Berhasil masuk keranjang!");
  }
}

function filterCategory(cat, btn) {
  document
    .querySelectorAll(".filter-btn")
    .forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  loadProducts(cat);
}

// --- FUNGSI TESTIMONI ---

// Fungsi menampilkan testimoni di halaman
async function loadTestimonials() {
  const res = await fetch("/api/testimonials");
  const data = await res.json();
  const list = document.getElementById("testi-list");
  if (!list) return; // Mencegah error jika element tidak ada

  list.innerHTML = "";
  data.forEach((t) => {
    list.innerHTML += `
      <div class="card">
        <div class="card-content">
          <strong>${t.username}</strong> 
          <span style="color: #facc15;">${"★".repeat(t.rating)}${"☆".repeat(
      5 - t.rating
    )}</span>
          <p style="margin: 10px 0; font-style: italic;">"${t.comment}"</p>
          <small style="color: #64748b;">Produk: ${t.product_name}</small>
        </div>
      </div>`;
  });
}

// Fungsi mengirim testimoni (Manual Input)
async function submitTesti() {
  const product_name = document.getElementById("testi-product-name").value;
  const rating = document.getElementById("testi-rating").value;
  const comment = document.getElementById("testi-comment").value;

  if (!product_name || !rating || !comment) return alert("Lengkapi data!");

  const res = await fetch("/api/testimonials", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ product_name, rating, comment }),
  });

  if (res.ok) {
    alert("Testimoni terkirim!");
    location.reload();
  }
}
// Variabel global untuk menyimpan data pesanan sementara
let currentOrders = [];

async function loadMyOrders() {
  const res = await fetch("/api/my-orders");
  const orders = await res.json();
  currentOrders = orders; // Simpan ke variabel global

  const list = document.getElementById("cart-list");
  const totalDisplay = document.getElementById("total-belanja");

  if (!list) return;

  let total = 0;
  if (orders.length === 0) {
    list.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:20px;">Belum ada pesanan.</td></tr>`;
    totalDisplay.innerText = "Total: Rp 0";
    return;
  }

  list.innerHTML = orders
    .map((o) => {
      total += o.price;
      return `
        <tr style="border-bottom: 1px solid #eee;">
            <td style="padding: 15px;"><strong>${o.product_name}</strong></td>
            <td style="padding: 15px;">Rp ${o.price.toLocaleString(
              "id-ID"
            )}</td>
            <td style="padding: 15px;">${o.date}</td>
            <td style="padding: 15px;"><span style="background:#dcfce7; color:#166534; padding:4px 8px; border-radius:5px; font-size:12px;">${
              o.status
            }</span></td>
        </tr>`;
    })
    .join("");

  totalDisplay.innerText = `Total: Rp ${total.toLocaleString("id-ID")}`;
}

function checkoutWA() {
  if (currentOrders.length === 0) return alert("Keranjang kosong!");

  const nomorWA = "491781679424"; // Nomor kamu
  let pesan = `Halo Admin Daudstore, saya ingin bayar pesanan saya:\n\n`;

  let total = 0;
  currentOrders.forEach((o, index) => {
    pesan += `${index + 1}. ${o.product_name} - Rp ${o.price.toLocaleString(
      "id-ID"
    )}\n`;
    total += o.price;
  });

  pesan += `\n*Total: Rp ${total.toLocaleString("id-ID")}*\n`;
  pesan += `\nMohon info instruksi pembayarannya. Terima kasih!`;

  // Encode pesan agar bisa dibaca URL
  const url = `https://wa.me/${nomorWA}?text=${encodeURIComponent(pesan)}`;
  window.open(url, "_blank");
}
// Fungsi untuk membuka gambar satu layar
function zoomImage(src, alt) {
  const modal = document.getElementById("imageModal");
  const modalImg = document.getElementById("imgFull");
  const captionText = document.getElementById("caption-zoom");

  modal.style.display = "block";
  modalImg.src = src;
  captionText.innerHTML = alt;
}

// Fungsi untuk menutup gambar
function closeModal() {
  document.getElementById("imageModal").style.display = "none";
}
let slideIndex = 0;

function runBanner() {
  const slides = document.querySelectorAll(".banner-slide");
  if (slides.length === 0) return;

  // Hilangkan class active dari semua slide
  slides.forEach((slide) => slide.classList.remove("active"));

  // Tambah index
  slideIndex++;
  if (slideIndex > slides.length) {
    slideIndex = 1;
  }

  // Tambah class active ke slide yang sekarang
  slides[slideIndex - 1].classList.add("active");

  // Jalankan lagi setiap 3 detik
  setTimeout(runBanner, 3000);
}

// Panggil fungsi ini di dalam DOMContentLoaded yang sudah ada
document.addEventListener("DOMContentLoaded", () => {
  // ... kodingan loadProducts, dll yang sudah ada ...

  // Panggil fungsi banner jika ada di halaman ini
  if (document.querySelector(".banner-slide")) {
    runBanner();
  }
});
