const loadingOverlay = document.getElementById("adminLoadingOverlay");
const sidebar = document.getElementById("adminSidebar");
const mobileMenuButton = document.getElementById("adminMobileMenuButton");
const logoutButton = document.getElementById("adminLogoutButton");
const sidebarAdminName = document.getElementById("sidebarAdminName");
const sidebarAdminEmail = document.getElementById("sidebarAdminEmail");
const applicationsTableBody = document.getElementById("applicationsTableBody");
const applicationsSearchInput = document.getElementById("applicationsSearchInput");
const applicationsStatusFilter = document.getElementById("applicationsStatusFilter");
const applicationsResultCount = document.getElementById("applicationsResultCount");
const applicationsMessage = document.getElementById("applicationsMessage");
const refreshApplicationsButton = document.getElementById("refreshApplicationsButton");

let allApplications = [];

function hideLoadingOverlay() {
  if (loadingOverlay) {
    loadingOverlay.classList.add("hidden");
  }
}

function showLoadingOverlay() {
  if (loadingOverlay) {
    loadingOverlay.classList.remove("hidden");
  }
}

// Qo'shtirnoqlar xatosi to'g'irlangan escapeHtml funksiyasi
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

function showApplicationsMessage(message, type) {
  if (!applicationsMessage) {
    return;
  }
  applicationsMessage.textContent = message;
  applicationsMessage.className = "applications-message " + (type || "error");
}

function clearApplicationsMessage() {
  if (!applicationsMessage) {
    return;
  }
  applicationsMessage.textContent = "";
  applicationsMessage.className = "applications-message";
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
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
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
}

async function loadApplications() {
  clearApplicationsMessage();
  const result = await window.supabaseClient
    .from("applications")
    .select("id, full_name, student_phone, parent_phone, age, course_name, preferred_time, message, language, status, created_at")
    .order("created_at", { ascending: false });

  if (result.error) {
    throw result.error;
  }
  allApplications = result.data || [];
  applyApplicationsFilters();
}

function applyApplicationsFilters() {
  const searchValue = applicationsSearchInput
    ? applicationsSearchInput.value.trim().toLowerCase()
    : "";
  const statusValue = applicationsStatusFilter
    ? applicationsStatusFilter.value
    : "all";

  const filteredApplications = allApplications.filter(function (application) {
    const searchableText = [
      application.full_name,
      application.student_phone,
      application.parent_phone,
      application.course_name,
      application.preferred_time,
      application.message
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    const matchesSearch = searchableText.includes(searchValue);
    const matchesStatus = statusValue === "all" || application.status === statusValue;

    return matchesSearch && matchesStatus;
  });

  renderApplications(filteredApplications);
}

// Jadval qatorlari uzilib qolmasligi uchun to'liq yozilgan renderApplications
function renderApplications(applications) {
  if (!applicationsTableBody) {
    return;
  }
  if (applicationsResultCount) {
    const label = applications.length === 1 ? "application" : "applications";
    applicationsResultCount.textContent = applications.length + " " + label;
  }
  if (!applications || applications.length === 0) {
    applicationsTableBody.innerHTML =
      '<tr><td colspan="7" style="text-align:center;">No applications match the selected filters.</td></tr>';
    return;
  }

  let rows = "";
  applications.forEach(function (application) {
    const status = normalizeStatus(application.status);
    const studentName = escapeHtml(application.full_name);
    const courseName = escapeHtml(application.course_name || "Not selected");
    const studentPhone = escapeHtml(application.student_phone || "—");
    const parentPhone = escapeHtml(application.parent_phone || "Not provided");
    const age = escapeHtml(application.age || "—");
    const preferredTime = escapeHtml(application.preferred_time || "Not provided");
    const applicationMessage = escapeHtml(application.message || "");
    const applicationDate = escapeHtml(formatApplicationDate(application.created_at));

    rows +=
      '<tr data-application-id="' + escapeHtml(application.id) + '">' +
        '<td>' +
          '<strong>' + studentName + '</strong>' +
          (applicationMessage ? '<br><span class="application-detail" style="font-size:0.9em; color:#666;">' + applicationMessage + '</span>' : "") +
        '</td>' +
        '<td>' + courseName + '</td>' +
        '<td>' +
          '<a href="tel:' + studentPhone + '">' + studentPhone + '</a><br>' +
          '<span class="application-detail" style="font-size:0.9em; color:#666;">Parent: ' + parentPhone + '</span>' +
        '</td>' +
        '<td>' +
          'Age: ' + age + '<br>' +
          '<span class="application-detail" style="font-size:0.9em; color:#666;">' + preferredTime + '</span>' +
        '</td>' +
        '<td>' +
          '<select class="application-status-select">' +
            '<option value="new"' + (status === "new" ? " selected" : "") + '>New</option>' +
            '<option value="contacted"' + (status === "contacted" ? " selected" : "") + '>Contacted</option>' +
            '<option value="accepted"' + (status === "accepted" ? " selected" : "") + '>Accepted</option>' +
            '<option value="rejected"' + (status === "rejected" ? " selected" : "") + '>Rejected</option>' +
          '</select>' +
        '</td>' +
        '<td>' + applicationDate + '</td>' +
        '<td>' +
          '<div class="application-actions">' +
            '<button type="button" class="application-action-button application-save-button" data-action="save">Save</button> ' +
            '<button type="button" class="application-action-button application-delete-button" data-action="delete">Delete</button>' +
          '</div>' +
        '</td>' +
      '</tr>';
  });
  applicationsTableBody.innerHTML = rows;
}

async function updateApplicationStatus(applicationId, newStatus, saveButton) {
  saveButton.disabled = true;
  saveButton.textContent = "Saving...";
  try {
    const result = await window.supabaseClient
      .from("applications")
      .update({ status: newStatus })
      .eq("id", applicationId);

    if (result.error) {
      throw result.error;
    }

    const application = allApplications.find(function (item) {
      return item.id === applicationId;
    });

    if (application) {
      application.status = newStatus;
    }

    showApplicationsMessage("Application status updated successfully.", "success");
    applyApplicationsFilters();
  } catch (error) {
    console.error("Application update failed:", error);
    showApplicationsMessage("The application status could not be updated.", "error");
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = "Save";
  }
}

async function deleteApplication(applicationId, deleteButton) {
  const confirmed = window.confirm("Are you sure you want to permanently delete this application?");
  if (!confirmed) {
    return;
  }
  deleteButton.disabled = true;
  deleteButton.textContent = "Deleting...";
  try {
    const result = await window.supabaseClient
      .from("applications")
      .delete()
      .eq("id", applicationId);

    if (result.error) {
      throw result.error;
    }

    allApplications = allApplications.filter(function (application) {
      return application.id !== applicationId;
    });

    showApplicationsMessage("Application deleted successfully.", "success");
    applyApplicationsFilters();
  } catch (error) {
    console.error("Application deletion failed:", error);
    showApplicationsMessage("The application could not be deleted.", "error");
    deleteButton.disabled = false;
    deleteButton.textContent = "Delete";
  }
}

function handleApplicationsTableClick(event) {
  const clickedButton = event.target.closest(".application-action-button");
  if (!clickedButton) {
    return;
  }
  const tableRow = clickedButton.closest("tr[data-application-id]");
  if (!tableRow) {
    return;
  }
  const applicationId = tableRow.getAttribute("data-application-id");
  const action = clickedButton.getAttribute("data-action");

  if (action === "save") {
    const statusSelect = tableRow.querySelector(".application-status-select");
    if (!statusSelect) {
      return;
    }
    updateApplicationStatus(applicationId, statusSelect.value, clickedButton);
  }
  
  if (action === "delete") {
    deleteApplication(applicationId, clickedButton);
  }
}

async function handleRefreshApplications() {
  if (!refreshApplicationsButton) {
    return;
  }
  refreshApplicationsButton.disabled = true;
  refreshApplicationsButton.textContent = "Refreshing...";
  try {
    await loadApplications();
    showApplicationsMessage("Applications refreshed.", "success");
  } catch (error) {
    console.error("Application refresh failed:", error);
    showApplicationsMessage("Applications could not be refreshed.", "error");
  } finally {
    refreshApplicationsButton.disabled = false;
    refreshApplicationsButton.textContent = "Refresh";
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

async function initializeApplicationsPage() {
  try {
    const admin = await getAuthorizedAdmin();
    if (!admin) {
      return;
    }
    displayAdminInformation(admin);
    await loadApplications();
  } catch (error) {
    console.error("Applications page initialization failed:", error);
    showApplicationsMessage("Applications could not be loaded. Check the database permissions.", "error");
  } finally {
    hideLoadingOverlay();
  }
}

// Event Listeners
if (applicationsSearchInput) {
  applicationsSearchInput.addEventListener("input", applyApplicationsFilters);
}
if (applicationsStatusFilter) {
  applicationsStatusFilter.addEventListener("change", applyApplicationsFilters);
}
if (applicationsTableBody) {
  applicationsTableBody.addEventListener("click", handleApplicationsTableClick);
}
if (refreshApplicationsButton) {
  refreshApplicationsButton.addEventListener("click", handleRefreshApplications);
}
if (logoutButton) {
  logoutButton.addEventListener("click", handleLogout);
}
if (mobileMenuButton) {
  mobileMenuButton.addEventListener("click", toggleMobileSidebar);
}
window.addEventListener("resize", closeMobileSidebarOnResize);

window.supabaseClient.auth.onAuthStateChange(function (event, session) {
  if (event === "SIGNED_OUT" || !session) {
    window.location.replace("index.html");
  }
});

initializeApplicationsPage();