
const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const method = (options.method || "GET").toUpperCase();

  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  // The backend requires the CSRF cookie to be echoed on write requests.
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const csrfCookie = document.cookie
      .split("; ")
      .find((cookie) => cookie.startsWith("csrf_token="));

    if (csrfCookie) {
      headers.set(
        "X-CSRF-Token",
        decodeURIComponent(csrfCookie.substring("csrf_token=".length))
      );
    }
  }

  let response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      method,
      headers,
      credentials: "include",
    });
  } catch {
    throw new Error(
      "Cannot connect to the server. Make sure the backend is running on port 5000."
    );
  }

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      result.message ||
      result.error ||
      result.errors?.[0]?.message ||
      "Request failed. Please try again.";

    const error = new Error(message);
    error.status = response.status;
    error.code = result.code || result.details?.code;
    error.details = result.errors || result.details?.errors || [];
    throw error;
  }

  return result.data ?? result;
}

function normalizeUser(user) {
  if (!user) return null;

  const role = user.role;
  const accountStatus = user.accountStatus ?? user.account_status;
  const applicationStatus =
    user.instructor?.applicationStatus ??
    user.student?.applicationStatus ??
    user.application?.status ??
    user.applicationStatus;

  let status = accountStatus || "pending";

  if (role === "student") {
    if (applicationStatus === "selected") {
      status = "enrolled";
    } else if (applicationStatus) {
      status = applicationStatus;
    }
  }

  return {
    ...user,
    id: user.id,
    name: user.fullName ?? user.name ?? user.full_name ?? "",
    fullName: user.fullName ?? user.name ?? user.full_name ?? "",
    email: user.email,
    role,
    status,
    accountStatus,
    domain:
      user.instructor?.domain?.name ??
      user.student?.domain?.name ??
      user.domain?.name ??
      user.domain ??
      "",
  };
}

export async function listDomains() {
  const result = await request("/domains");
  const domains = result.domains ?? result;

  return domains.map((domain) => ({
    id: domain.id,
    name: domain.name,
  }));
}

export const DOMAINS = [
  "Web Development",
  "Game Development",
  "AI Agents",
  "Artificial Intelligence",
  "Cyber Security",
];

export async function login(email, password) {
  try {
    const result = await request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    const user = normalizeUser(result.user);

    if (!user) {
      return { ok: false, error: "The server did not return a user account." };
    }

    if (user.accountStatus === "deactivated") {
      return { ok: false, status: "deactivated", user };
    }

    // Instructors must wait until a manager approves their application.
    if (user.role === "instructor" && user.accountStatus !== "active") {
      return { ok: false, status: user.accountStatus, user };
    }

    // A blocked or rejected student must not enter the dashboard.
    if (
      user.role === "student" &&
      ["blocked", "rejected", "pending"].includes(user.status)
    ) {
      return { ok: false, status: user.status, user };
    }

    return { ok: true, user };
  } catch (error) {
    return { ok: false, error: error.message, status: error.status };
  }
}

export async function signup(values) {
  try {
    const role = values.role;
    const domainId = values.domainId;

    if (!domainId) {
      return { ok: false, error: "Please select a valid domain." };
    }

    const body = {
      fullName: (values.fullName ?? values.name ?? "").trim(),
      fatherName: (values.fatherName ?? "").trim(),
      contactNumber: (values.contactNumber ?? "").trim(),
      email: values.email.trim().toLowerCase(),
      password: values.password,
      confirmPassword: values.confirmPassword ?? values.confirm ?? "",
      domainId,
    };

    let result;

    if (role === "instructor") {
      if (!(values.cv instanceof File)) {
        return { ok: false, error: "Please upload your CV in PDF, DOC, or DOCX format." };
      }

      const formData = new FormData();

      Object.entries(body).forEach(([key, value]) => {
        formData.append(key, value);
      });

      if (values.qualifications) {
        formData.append("qualifications", values.qualifications);
      }

      formData.append("cv", values.cv);

      result = await request("/auth/register/instructor", {
        method: "POST",
        body: formData,
      });
    } else if (role === "student") {
      if (values.education) body.education = values.education;

      result = await request("/auth/register/student", {
        method: "POST",
        body: JSON.stringify(body),
      });
    } else {
      return { ok: false, error: "Invalid account type." };
    }

    const registered = result.user || {};
    const user = normalizeUser({
      ...registered,
      fullName: registered.fullName ?? registered.full_name ?? body.fullName,
      email: registered.email ?? body.email,
      role,
      accountStatus:
        registered.accountStatus ??
        registered.account_status ??
        (role === "instructor" ? "pending" : "active"),
      application:
        result.application
          ? { status: result.application.status }
          : undefined,
    });

    return {
      ok: true,
      user,
      application: result.application,
      message: result.message,
    };
  } catch (error) {
    return { ok: false, error: error.message, status: error.status };
  }
}

export async function getUser() {
  try {
    const result = await request("/auth/me");
    return normalizeUser(result.user);
  } catch {
    return null;
  }
}

export async function emailExists() {
  // The backend has no public email-existence endpoint.
  // Duplicate emails are detected safely during registration.
  return false;
}

export async function setStatus() {
  throw new Error(
    "Account status must be changed through the manager API."
  );
}

export async function logout() {
  try {
    await request("/auth/logout", { method: "POST" });
  } catch (error) {
    console.error("Server logout failed:", error.message);
  }
}

export async function listDemoAccounts() {
  return [];
}
