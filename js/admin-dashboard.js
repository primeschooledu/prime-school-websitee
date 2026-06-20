const loadingOverlay = document.getElementById("adminLoadingOverlay");
const sidebar = document.getElementById("adminSidebar");
const mobileMenuButton = document.getElementById("adminMobileMenuButton");
const logoutButton = document.getElementById("adminLogoutButton");
const sidebarAdminName = document.getElementById("sidebarAdminName");
const sidebarAdminEmail = document.getElementById("sidebarAdminEmail");
const dashboardWelcomeTitle = document.getElementById("dashboardWelcomeTitle");
const totalApplicationsCount = document.getElementById("totalApplicationsCount");
const newApplicationsCount = document.getElementById("newApplicationsCount");
const activeCoursesCount = document.getElementById("activeCoursesCount");
const activeStaffCount = document.getElementById("activeStaffCount");
const recentApplicationsTableBody = document.getElementById("recentApplicationsTableBody");

function hideLoadingOverlay() {
  if (loadingOverlay) {
    loadingOverlay.classList.add("hidden");
  }
}

// Xatolik to'g'irlangan escapeHtml funksiyasi
function escapeHtml(value) {
  if (value === null || value === undefined) {
    return "";
  }
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function showDashboardError(message) {
  if (!recentApplicationsTableBody) {
    return;
  }
  recentApplicationsTableBody.innerHTML =
    '<tr><td colspan="5" style="text-align:center; color:red;">' +
    escapeHtml(message) +
    '</td></tr>';
}

function formatApplicationDate(dateValue) {
  if (!dateValue) {
    return "—";
  }
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(date);
}

function normalizeStatus(status) {
  const allowedStatuses = ["new", "contacted", "accepted", "rejected"];
  if (allowedStatuses.includes(status)) {
    return status;
  }
  return "new";
}

async function getAuthorizedAdmin() {
  const sessionResult = await window.supabaseClient.auth.getSession();
  if (sessionResult.error) {
    throw sessionResult.error;
  }
  const session = sessionResult.data.session;
  if (!session || !session.user) {
    window.location.replace("index.html");
    return null;
  }
  const profileResult = await window.supabaseClient
    .from("admin_profiles")
    .select("user_id, full_name, role")
    .eq("user_id", session.user.id)
    .maybeSingle();
    
  if (profileResult.error) {
    throw profileResult.error;
  }
  if (!profileResult.data) {
    await window.supabaseClient.auth.signOut();
    window.location.replace("index.html");
    return null;
  }
  return {
    user: session.user,
    profile: profileResult.data
  };
}

function displayAdminInformation(admin) {
  let adminName = "Administrator";
  if (admin.profile.full_name && admin.profile.full_name.trim() !== "") {
    adminName = admin.profile.full_name.trim();
  }
  if (sidebarAdminName) {
    sidebarAdminName.textContent = adminName;
  }
  if (sidebarAdminEmail) {
    sidebarAdminEmail.textContent = admin.user.email || "Authorized administrator";
  }
  if (dashboardWelcomeTitle) {
    dashboardWelcomeTitle.textContent = "Welcome, " + adminName;
  }
}

async function loadApplicationCounts() {
  const totalRequest = window.supabaseClient
    .from("applications")
    .select("*", { count: "exact", head: true });
    
  const newRequest = window.supabaseClient
    .from("applications")
    .select("*", { count: "exact", head: true })
    .eq("status", "new");
    
  const results = await Promise.all([totalRequest, newRequest]);
  const totalResult = results[0];
  const newResult = results[1];
  
  if (totalResult.error) {
    throw totalResult.error;
  }
  if (newResult.error) {
    throw newResult.error;
  }
  if (totalApplicationsCount) {
    totalApplicationsCount.textContent = totalResult.count || 0;
  }
  if (newApplicationsCount) {
    newApplicationsCount.textContent = newResult.count || 0;
  }
}

async function loadCourseCount() {
  const result = await window.supabaseClient
    .from("courses")
    .select("*", { count: "exact", head: true })
    .eq("is_active", true);
    
  if (result.error) {
    throw result.error;
  }
  if (activeCoursesCount) {
    activeCoursesCount.textContent = result.count || 0;
  }
}

async function loadStaffCount() {
  const result = await window.supabaseClient
    .from("staff")
    .select("*", { count: "exact", head: true })
    .eq("is_active", true);
    
  if (result.error) {
    throw result.error;
  }
  if (activeStaffCount) {
    activeStaffCount.textContent = result.count || 0;
  }
}

async function loadRecentApplications() {
  const result = await window.supabaseClient
    .from("applications")
    .select("id, full_name, student_phone, course_name, status, created_at")
    .order("created_at", { ascending: false })
    .limit(6);
    
  if (result.error) {
    throw result.error;
  }
  if (!recentApplicationsTableBody) {
    return;
  }
  
  const applications = result.data;
  if (!applications || applications.length === 0) {
    recentApplicationsTableBody.innerHTML =
      '<tr><td colspan="5" style="text-align:center;">No applications have been submitted yet.</td></tr>';
    return;
  }
  
  let rows = "";
  applications.forEach(function (application) {
    const status = normalizeStatus(application.status);
    const studentName = escapeHtml(application.full_name);
    const courseName = escapeHtml(application.course_name || "Not selected");
    const studentPhone = escapeHtml(application.student_phone);
    const formattedDate = escapeHtml(formatApplicationDate(application.created_at));

    rows +=
      '<tr>' +
        '<td>' + studentName + '</td>' +
        '<td>' + courseName + '</td>' +
        '<td>' + studentPhone + '</td>' +
        '<td>' +
          '<span class="admin-status-badge ' + status + '">' +
            escapeHtml(status) +
          '</span>' +
        '</td>' +
        '<td>' + formattedDate + '</td>' +
      '</tr>';
  });
  recentApplicationsTableBody.innerHTML = rows;
}

async function initializeDashboard() {
  try {
    const admin = await getAuthorizedAdmin();
    if (!admin) {
      return;
    }

    displayAdminInformation(admin);

    await Promise.all([
      loadApplicationCounts(),
      loadCourseCount(),
      loadStaffCount(),
      loadRecentApplications()
    ]);
  } catch (error) {
    console.error("Dashboard initialization failed:", error);
    showDashboardError("Dashboard information could not be loaded. Check the database permissions and try again.");
  } finally {
    hideLoadingOverlay();
  }
}

async function handleLogout() {
  if (!logoutButton) {
    return;
  }
  logoutButton.disabled = true;
  logoutButton.textContent = "Signing out...";
  try {
    const result = await window.supabaseClient.auth.signOut();
    if (result.error) {
      throw result.error;
    }
    window.location.replace("index.html");
  } catch (error) {
    console.error("Sign out failed:", error);
    logoutButton.disabled = false;
    logoutButton.textContent = "Sign Out";
    window.alert("Unable to sign out. Please try again.");
  }
}

function toggleMobileSidebar() {
  if (!sidebar || !mobileMenuButton) {
    return;
  }
  const isOpen = sidebar.classList.toggle("open");
  mobileMenuButton.setAttribute("aria-expanded", String(isOpen));
}

function closeMobileSidebarOnResize() {
  if (window.innerWidth > 820 && sidebar && mobileMenuButton) {
    sidebar.classList.remove("open");
    mobileMenuButton.setAttribute("aria-expanded", "false");
  }
}

function closeSidebarAfterNavigation(event) {
  if (window.innerWidth > 820 || !sidebar) {
    return;
  }
  const clickedLink = event.target.closest(".admin-sidebar-navigation a");
  if (!clickedLink) {
    return;
  }
  sidebar.classList.remove("open");
  if (mobileMenuButton) {
    mobileMenuButton.setAttribute("aria-expanded", "false");
  }
}

if (logoutButton) {
  logoutButton.addEventListener("click", handleLogout);
}
if (mobileMenuButton) {
  mobileMenuButton.addEventListener("click", toggleMobileSidebar);
}
if (sidebar) {
  sidebar.addEventListener("click", closeSidebarAfterNavigation);
}
window.addEventListener("resize", closeMobileSidebarOnResize);

window.supabaseClient.auth.onAuthStateChange(function (event, session) {
  if (event === "SIGNED_OUT" || !session) {
    window.location.replace("index.html");
  }
});

initializeDashboard();