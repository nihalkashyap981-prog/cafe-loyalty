
const $ = (s, root = document) => root.querySelector(s);
const app = $("#app");

let page = (location.pathname.split("/").pop() || "index.html")
  .replace(".html", "") || "index";

const nav = [
  ["Home", "/"],
  ["Menu", "/menu.html"],
  ["Loyalty", "/loyalty.html"],
  ["Dashboard", "/dashboard.html"],
  ["Order", "/order.html"]
];

let user = null;
let cart = [];

try {
  cart = JSON.parse(localStorage.getItem("cafeNoirCart") || "[]");
  if (!Array.isArray(cart)) cart = [];
} catch {
  cart = [];
}

let products = [];

const money = n =>
  "₹" + Number(n || 0).toLocaleString("en-IN");

async function api(url, opts = {}) {
  const r = await fetch("/api" + url, {
    ...opts,
    headers: {
      "Content-Type": "application/json",
      ...(opts.headers || {})
    },
    credentials: "same-origin"
  });

  const d = await r.json().catch(() => ({}));

  if (!r.ok) {
    throw new Error(d.error || "Something went wrong");
  }

  return d;
}

function toast(msg) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = msg;
  document.body.append(t);
  setTimeout(() => t.remove(), 2600);
}

function saveCart() {
  localStorage.setItem("cafeNoirCart", JSON.stringify(cart));
}

function cartQuantity() {
  return cart.reduce((a, x) => a + Number(x.quantity || 0), 0);
}

// HEADER
function header() {
  return `
    <header class="nav">
      <div class="nav-left">
        <button class="menu-toggle" id="toggle" type="button">☰</button>

        <a class="brand" href="/">
          ☕ Café Noir
          <small>COFFEE • FOOD • VIBES</small>
        </a>
      </div>

      <nav class="links" id="links">
        <div class="sidebar-header">
          <span class="brand" style="font-size:20px">
            ☕ Café Noir
          </span>
          <button class="close-btn" id="closeSidebar" type="button">✕</button>
        </div>

        <div class="sidebar-links">
          ${nav.map(([n, u]) => `
            <a class="${
              (u === "/" && page === "index") ||
              (u !== "/" && u.includes(page))
                ? "active"
                : ""
            }" href="${u}">${n}</a>
          `).join("")}
        </div>
      </nav>

      <div class="nav-right">
        <a class="btn" href="/order.html">
          Order Now
          <span id="cartCount">${cartQuantity()}</span>
        </a>
      </div>
    </header>
  `;
}

// FOOTER
function footer() {
  return `
    <footer class="footer">
      ☕ <b class="gold">Café Noir</b>
      <p>Good Coffee. Better Mood. • Crafted with care.</p>
      © ${new Date().getFullYear()} Café Noir
    </footer>
  `;
}

// SIDEBAR
function closeSidebar() {
  $("#links")?.classList.remove("open");
  $("#overlay")?.classList.remove("active");
}

function shell(content) {
  app.innerHTML =
    header() +
    `<div class="sidebar-overlay" id="overlay"></div>` +
    content +
    footer();

  const toggle = $("#toggle");
  const close = $("#closeSidebar");
  const overlay = $("#overlay");

  if (toggle) {
    toggle.onclick = () => {
      $("#links")?.classList.add("open");
      overlay?.classList.add("active");
    };
  }

  if (close) close.onclick = closeSidebar;
  if (overlay) overlay.onclick = closeSidebar;
}

// PRODUCT CARD
function productCard(p) {
  return `
    <article class="product">
      <img src="${p.image || ""}" alt="${p.name || "Product"}" loading="lazy">

      <div class="between">
        <span class="eyebrow">${p.category || "Café favourite"}</span>
        <span class="price">${money(p.price)}</span>
      </div>

      <h3>${p.name || ""}</h3>
      <p>${p.description || ""}</p>

      <button onclick="addCart(${Number(p.id)})">
        Add to Order +
      </button>
    </article>
  `;
}

// CART
window.addCart = id => {
  const p = products.find(x => Number(x.id) === Number(id));
  if (!p) return;

  const found = cart.find(x => Number(x.productId) === Number(id));

  if (found) {
    found.quantity++;
  } else {
    cart.push({
      productId: p.id,
      name: p.name,
      price: Number(p.price),
      quantity: 1,
      image: p.image
    });
  }

  saveCart();

  const count = $("#cartCount");
  if (count) count.textContent = cartQuantity();

  toast(p.name + " added to your order");
};

async function loadProducts() {
  products = await api("/menu");
  if (!Array.isArray(products)) products = [];
}

// HOME
async function home() {
  await loadProducts();

  shell(`
    <main>
      <section class="container hero">
        <div>
          <div class="eyebrow">Welcome to Café Noir</div>

          <h1>Good Coffee,<br><span>Better Mood.</span></h1>

          <p class="lead">
            Sip. Relax. Repeat. Discover beautifully crafted coffee,
            fresh flavours and little moments worth slowing down for.
          </p>

          <div class="actions">
            <a class="btn" href="/order.html">Order Now →</a>
            <a class="btn secondary" href="/menu.html">Explore Menu ↗</a>
          </div>

          <div class="stats">
            <div class="stat">
              ✦<br><b>Premium</b><br>
              <small class="muted">Quality</small>
            </div>

            <div class="stat">
              ◇<br><b>Freshly</b><br>
              <small class="muted">Brewed</small>
            </div>

            <div class="stat">
              ♛<br><b>Exclusive</b><br>
              <small class="muted">Rewards</small>
            </div>
          </div>
        </div>

        <div class="hero-img" role="img" aria-label="Freshly brewed coffee"></div>
      </section>

      <section class="container">
        <div class="section-head">
          <div>
            <div class="eyebrow">A little indulgence</div>
            <h2>Signature <span class="gold">Favourites</span></h2>
          </div>

          <a class="btn secondary" href="/menu.html">View full menu</a>
        </div>

        <div class="grid four">
          ${products.filter(p => p.featured).slice(0, 4).map(productCard).join("")}
        </div>
      </section>

      <section class="container panel">
        <div class="eyebrow">The Café Noir feeling</div>
        <h2>Made for your <span class="gold">me-time.</span></h2>

        <p class="lead">
          Thoughtfully brewed coffee, warm hospitality and a cosy place to pause.
          Every cup is an invitation to enjoy the moment.
        </p>

        <a class="btn" href="/loyalty.html">Discover Rewards →</a>
      </section>
    </main>
  `);
}

// MENU
async function menu() {
  await loadProducts();

  const cats = await api("/menu/categories");

  shell(`
    <main class="container">
      <div class="eyebrow">Freshly brewed. Perfectly served.</div>

      <h2>
        Delicious Choices<br>
        <span class="gold">For Every Craving</span>
      </h2>

      <div class="field">
        <input id="search" placeholder="Search coffee, tea, desserts...">
      </div>

      <div class="filters" id="filters">
        <button class="active" data-cat="All">All</button>

        ${cats.map(c => `
          <button data-cat="${c.name}">${c.name}</button>
        `).join("")}
      </div>

      <div class="grid four" id="products">
        ${products.map(productCard).join("")}
      </div>
    </main>
  `);

  $("#filters").onclick = e => {
    const button = e.target.closest("button[data-cat]");
    if (!button) return;

    $("#filters").querySelectorAll("button").forEach(b => {
      b.classList.toggle("active", b === button);
    });

    renderFiltered(button.dataset.cat, $("#search").value);
  };

  $("#search").oninput = () => {
    renderFiltered($("#filters .active").dataset.cat, $("#search").value);
  };
}

function renderFiltered(cat, q) {
  const query = q.toLowerCase();

  const list = products.filter(p =>
    (cat === "All" || p.category === cat) &&
    (`${p.name} ${p.description || ""}`).toLowerCase().includes(query)
  );

  $("#products").innerHTML = list.length
    ? list.map(productCard).join("")
    : `<div class="empty">No matching items found.</div>`;
}

// AUTH BOX
async function authBox() {
  if (user) return "";

  return `
    <div class="panel">
      <h3>Member sign in</h3>
      <p class="muted">Log in to see your orders and earn rewards.</p>

      <div class="field">
        <input id="email" type="email" placeholder="Email address">
      </div>

      <div class="field">
        <input id="password" type="password" placeholder="Password (8+ characters)">
      </div>

      <div class="field">
        <input id="name" placeholder="Your name (for new account)">
      </div>

      <div class="field">
        <input id="phone" placeholder="Phone (optional)">
      </div>

      <div class="row">
        <button id="login">Log In</button>
        <button class="btn secondary" id="register">Create Account</button>
      </div>
    </div>
  `;
}

// LOYALTY
async function loyalty() {
  let data = null;

  if (user) {
    try {
      data = await api("/loyalty");
    } catch (e) {
      toast(e.message);
    }
  }

  shell(`
    <main class="container">
      <div class="eyebrow">Sip more, earn more</div>
      <h2>Loyalty <span class="gold">Programme</span></h2>

      ${
        user
          ? `
            <div class="grid">
              <div class="gold-card">
                <div class="eyebrow">Café Noir member</div>
                <strong>${user.name}</strong>
                <p>MEMBER • CN-${String(user.id).padStart(5, "0")}</p>
                <h2>${data?.points ?? 0} points</h2>

                <div class="progress">
                  <span style="width:${Math.min((data?.points ?? 0) % 100, 100)}%"></span>
                </div>

                <small>
                  ${100 - ((data?.points ?? 0) % 100)}
                  points to your next free coffee
                </small>
              </div>

              <div class="panel">
                <h3>How it works</h3>
                <p class="muted">
                  Earn 1 point for every ₹100 spent on completed orders.
                  Redeem 100 points for a free regular coffee.
                </p>
              </div>
            </div>

            <section class="container">
              <h2>Available <span class="gold">Rewards</span></h2>

              <div class="grid">
                ${["Free Regular Coffee", "₹50 Café Voucher", "Free Dessert"].map((n, i) => `
                  <div class="panel">
                    <h3>${n}</h3>
                    <p class="gold">${[100, 250, 300][i]} points</p>
                    <button onclick="redeem('${n}')">Redeem</button>
                  </div>
                `).join("")}
              </div>
            </section>

            <div class="panel">
              <h3>Points history</h3>

              ${
                data?.history?.length
                  ? data.history.map(x => `
                      <div class="between">
                        <span>${x.description}</span>
                        <b class="gold">${x.points > 0 ? "+" : ""}${x.points}</b>
                      </div>
                    `).join("")
                  : "No points activity yet."
              }
            </div>
          `
          : `
            <div class="panel">
              <h3>Join the Café Noir Club</h3>
              <p class="muted">
                Earn 1 point for every ₹100 spent and unlock exclusive rewards.
              </p>
              <a class="btn" href="/dashboard.html">Log in / Register</a>
            </div>
          `
      }
    </main>
  `);

  if (!user) bindAuth();

  window.redeem = async name => {
    try {
      await api("/loyalty/redeem", {
        method: "POST",
        body: JSON.stringify({ rewardName: name })
      });

      toast("Reward redeemed");
      await loyalty();
    } catch (e) {
      toast(e.message);
    }
  };
}

// AUTH ACTIONS
function bindAuth() {
  const login = $("#login");
  const reg = $("#register");

  if (login) {
    login.onclick = async () => {
      try {
        await api("/auth/login", {
          method: "POST",
          body: JSON.stringify({
            email: $("#email").value,
            password: $("#password").value
          })
        });

        location.reload();
      } catch (e) {
        toast(e.message);
      }
    };
  }

  if (reg) {
    reg.onclick = async () => {
      try {
        await api("/auth/register", {
          method: "POST",
          body: JSON.stringify({
            name: $("#name").value,
            email: $("#email").value,
            phone: $("#phone").value,
            password: $("#password").value
          })
        });

        location.reload();
      } catch (e) {
        toast(e.message);
      }
    };
  }
}

// DASHBOARD
async function dashboard() {
  let d = null;

  if (user) {
    try {
      d = await api("/dashboard/overview");
    } catch (e) {
      toast(e.message);
    }
  }

  shell(`
    <main class="container">
      <div class="eyebrow">Your Café Noir account</div>
      <h2>My <span class="gold">Dashboard</span></h2>

      ${
        user
          ? `
            <div class="dashboard-grid">
              <aside class="panel side">
                <b class="gold">${user.name}</b>
                <a class="active" href="/dashboard.html">Overview</a>
                <a href="/order.html">My Orders</a>
                <a href="/loyalty.html">Loyalty Points</a>
                <a href="#profile">Profile</a>
                <a href="#" id="logout">Logout</a>
              </aside>

              <section>
                <div class="grid">
                  <div class="stat">
                    <span class="muted">Total Orders</span>
                    <h2>${d?.totalOrders ?? 0}</h2>
                  </div>

                  <div class="stat">
                    <span class="muted">Loyalty Points</span>
                    <h2>${d?.points ?? 0}</h2>
                  </div>

                  <div class="stat">
                    <span class="muted">Total Spent</span>
                    <h2>${money(d?.totalSpent ?? 0)}</h2>
                  </div>
                </div>

                <div class="panel" style="margin-top:18px">
                  <h3>Recent Orders</h3>

                  ${
                    d?.recentOrders?.length
                      ? d.recentOrders.map(o => `
                          <div class="between">
                            <span>${o.order_number} · ${o.status}</span>
                            <b class="gold">${money(o.total)}</b>
                          </div>
                        `).join("")
                      : "Your orders will appear here."
                  }
                </div>

                <div class="panel" id="profile" style="margin-top:18px">
                  <h3>Profile</h3>

                  <div class="field">
                    <label>Name</label>
                    <input id="profileName" value="${user.name || ""}">
                  </div>

                  <div class="field">
                    <label>Phone</label>
                    <input id="profilePhone" value="${user.phone || ""}">
                  </div>

                  <button id="saveProfile">Save Profile</button>
                </div>
              </section>
            </div>
          `
          : `
            <div class="grid">
              <div>
                <h3>Welcome to your account</h3>
                <p class="muted">
                  Sign in or create an account to manage orders and rewards.
                </p>
              </div>

              ${await authBox()}
            </div>
          `
      }
    </main>
  `);

  if (user) {
    $("#logout").onclick = async e => {
      e.preventDefault();

      try {
        await api("/auth/logout", { method: "POST" });
        user = null;
        location.href = "/";
      } catch (err) {
        toast(err.message);
      }
    };

    $("#saveProfile").onclick = async () => {
      try {
        await api("/dashboard/profile", {
          method: "PUT",
          body: JSON.stringify({
            name: $("#profileName").value,
            phone: $("#profilePhone").value
          })
        });

        toast("Profile saved");
        location.reload();
      } catch (e) {
        toast(e.message);
      }
    };
  } else {
    bindAuth();
  }
}

// ORDER
async function order() {
  shell(`
    <main class="container">
      <div class="eyebrow">Freshly made for you</div>
      <h2>Your <span class="gold">Order</span></h2>

      <div class="grid" style="grid-template-columns:1.4fr 1fr">
        <section class="panel">
          <h3>Your Cart</h3>
          <div id="cartLines"></div>

          <div class="field">
            <label>Special instructions</label>
            <textarea id="instructions" placeholder="e.g. Less sugar, no ice..."></textarea>
          </div>
        </section>

        <aside class="panel">
          <h3>Order Summary</h3>

          <div class="between">
            <span class="muted">Subtotal</span>
            <b id="subtotal">₹0</b>
          </div>

          <div class="between">
            <span class="muted">Delivery fee</span>
            <b id="fee">₹0</b>
          </div>

          <div class="between">
            <span class="muted">Estimated tax (5%)</span>
            <b id="tax">₹0</b>
          </div>

          <hr style="border-color:var(--line)">

          <div class="between">
            <h3>Total</h3>
            <h3 class="gold" id="total">₹0</h3>
          </div>

          <div class="field">
            <label>Order type</label>
            <select id="orderType">
              <option value="pickup">Pickup at café</option>
              <option value="delivery">Delivery</option>
            </select>
          </div>

          <div class="field" id="addressField">
            <label>Delivery address</label>
            <textarea id="address" placeholder="Enter your full delivery address"></textarea>
          </div>

          <div class="field">
            <label>Payment</label>
            <select id="payment">
              <option value="pay_at_cafe">Pay at Café</option>
              <option value="cash_on_delivery">Cash on Delivery</option>
            </select>
          </div>

          <button id="place" style="width:100%">Place Order →</button>
          <p class="muted" id="orderMsg">
            Log in before placing your order.
          </p>
        </aside>
      </div>
    </main>
  `);

  renderCart();

  $("#orderType").onchange = renderCart;
  $("#place").onclick = placeOrder;
}

function renderCart() {
  const box = $("#cartLines");
  if (!box) return;

  box.innerHTML = cart.length
    ? cart.map(x => `
        <div class="cart-line">
          <div>
            <b>${x.name}</b>
            <div class="muted">${money(x.price)} each</div>
          </div>

          <div class="qty">
            <button onclick="changeQty(${Number(x.productId)},-1)">−</button>
            ${x.quantity}
            <button onclick="changeQty(${Number(x.productId)},1)">+</button>
          </div>

          <b class="gold">${money(x.price * x.quantity)}</b>
        </div>
      `).join("")
    : `
      <div class="empty">
        Your cart is empty.<br>
        <a class="gold" href="/menu.html">Explore the menu</a>
      </div>
    `;

  const sub = cart.reduce(
    (a, x) => a + Number(x.price) * Number(x.quantity),
    0
  );

  const fee =
    $("#orderType")?.value === "delivery" && sub ? 30 : 0;

  const tax = Math.round(sub * 0.05);

  $("#subtotal").textContent = money(sub);
  $("#fee").textContent = money(fee);
  $("#tax").textContent = money(tax);
  $("#total").textContent = money(sub + fee + tax);

  $("#addressField").classList.toggle(
    "hidden",
    $("#orderType").value !== "delivery"
  );
}

window.changeQty = (id, n) => {
  const item = cart.find(x => Number(x.productId) === Number(id));
  if (!item) return;

  item.quantity += n;

  if (item.quantity <= 0) {
    cart = cart.filter(x => x !== item);
  }

  saveCart();
  renderCart();

  const count = $("#cartCount");
  if (count) count.textContent = cartQuantity();
};

// PLACE ORDER
async function placeOrder() {
  if (!user) {
    toast("Please log in from Dashboard first.");
    return;
  }

  if (!cart.length) {
    toast("Your cart is empty.");
    return;
  }

  const orderType = $("#orderType").value;
  const address = $("#address").value;

  if (orderType === "delivery" && !address.trim()) {
    toast("Please enter your delivery address.");
    return;
  }

  const button = $("#place");
  button.disabled = true;
  button.textContent = "Placing Order...";

  try {
    const result = await api("/orders", {
      method: "POST",
      body: JSON.stringify({
        items: cart.map(x => ({
          productId: x.productId,
          quantity: x.quantity
        })),
        orderType,
        paymentMethod: $("#payment").value,
        address,
        instructions: $("#instructions").value
      })
    });

    cart = [];
    saveCart();

    toast("Order placed: " + result.order.order_number);

    $("#orderMsg").textContent =
      "Order placed successfully. Order ID: " +
      result.order.order_number +
      " · Points earned: " +
      result.pointsEarned;

    renderCart();

    const count = $("#cartCount");
    if (count) count.textContent = "0";

  } catch (e) {
    toast(e.message);
  } finally {
    button.disabled = false;
    button.textContent = "Place Order →";
  }
}

// INITIAL PAGE LOAD
async function init() {
  try {
    const d = await api("/auth/me");
    user = d.user || null;
  } catch {
    user = null;
  }

  try {
    if (page === "menu") {
      await menu();
    } else if (page === "loyalty") {
      await loyalty();
    } else if (page === "dashboard") {
      await dashboard();
    } else if (page === "order") {
      await order();
    } else {
      page = "index";
      await home();
    }
  } catch (e) {
    shell(`
      <main class="container">
        <div class="notice">${e.message}</div>
      </main>
    `);
  }
}

init();

