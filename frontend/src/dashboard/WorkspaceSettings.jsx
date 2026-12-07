import { useEffect, useMemo, useState } from "react";
import { FiLock, FiSave, FiUser } from "react-icons/fi";
import { useAuth } from "../auth/AuthContext";
import * as db from "../data/db";
import ProfilePictureSettings from "./ProfilePictureSettings";
import "./workspace-settings.css";

export default function WorkspaceSettings({ students = [] }) {
  const { user, refreshUser } = useAuth();
  const [profile, setProfile] = useState({ fullName: user?.name || "", email: user?.email || "", contactNumber: "", qualifications: "" });
  const [studentId, setStudentId] = useState("");
  const [studentProfile, setStudentProfile] = useState(null);
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const selectedStudent = useMemo(() => students.find((item) => String(item.id) === studentId), [students, studentId]);

  useEffect(() => {
    let live = true;
    if (user?.role === "instructor") db.getInstructorOwnProfile(user).then((item) => { if (live) setProfile(item); }).catch((cause) => { if (live) setError(cause.message); });
    return () => { live = false; };
  }, [user?.id]);

  useEffect(() => {
    let live = true;
    if (!selectedStudent) { setStudentProfile(null); return undefined; }
    db.getStudentDetails(selectedStudent.id, user).then((item) => { if (live) setStudentProfile(item); }).catch((cause) => { if (live) setError(cause.message); });
    return () => { live = false; };
  }, [selectedStudent?.id, user?.id]);

  const save = async (event, action) => {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try { await action(); setNotice("Changes saved successfully."); }
    catch (cause) { setError(cause.message || "Could not save changes."); }
    finally { setBusy(false); }
  };

  const savePassword = (event) => save(event, async () => {
    if (passwords.newPassword.length < 8) throw new Error("Use at least 8 characters for the new password.");
    if (passwords.newPassword !== passwords.confirmPassword) throw new Error("The new passwords do not match.");
    await db.changeAccountPassword(user, passwords.currentPassword, passwords.newPassword);
    setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
  });

  return <main className="ws-settings">
    <header className="ws-head"><span>[ ACCOUNT SETTINGS ]</span><h1>Settings</h1><p>Manage your account and workspace information.</p></header>
    {notice && <p className="ws-notice" role="status">{notice}</p>}{error && <p className="ws-error" role="alert">{error}</p>}
    <section className="ws-card">
      <div className="ws-card-title"><FiUser /><div><h2>{user?.role === "student" ? "Account details" : "My profile"}</h2><p>{user?.role === "student" ? "Students may change their email address. Other profile details are managed by the instructor." : "Keep your contact information up to date."}</p></div></div>
      <ProfilePictureSettings />
      <form className="ws-form" onSubmit={(event) => save(event, async () => {
        if (user?.role === "instructor") {
          await db.updateAccountProfile(user, { fullName: profile.fullName, email: profile.email });
          await db.updateInstructorProfile(user, { contactNumber: profile.contactNumber, qualifications: profile.qualifications });
          if (!user.preview) await refreshUser();
        } else {
          await db.updateAccountProfile(user, { email: profile.email });
          if (!user.preview) await refreshUser();
        }
      })}>
        {user?.role === "instructor" && <label>Full name<input value={profile.fullName || ""} onChange={(event) => setProfile({ ...profile, fullName: event.target.value })} required /></label>}
        <label>Email address<input type="email" value={profile.email || ""} onChange={(event) => setProfile({ ...profile, email: event.target.value })} required /></label>
        {user?.role === "instructor" && <><label>Contact number<input value={profile.contactNumber || ""} onChange={(event) => setProfile({ ...profile, contactNumber: event.target.value })} required /></label><label>Qualifications<textarea value={profile.qualifications || ""} onChange={(event) => setProfile({ ...profile, qualifications: event.target.value })} rows="3" /></label></>}
        {user?.role === "student" && <p className="ws-readonly">Name: <b>{user.name}</b> · Domain: <b>{user.domain || "Not assigned"}</b></p>}
        <button className="ws-primary" type="submit" disabled={busy}><FiSave /> Save profile</button>
      </form>
    </section>
    <section className="ws-card">
      <div className="ws-card-title"><FiLock /><div><h2>Change password</h2><p>Enter your current password before choosing a new one.</p></div></div>
      <form className="ws-form ws-password-form" onSubmit={savePassword}>
        <label>Current password<input type="password" autoComplete="current-password" value={passwords.currentPassword} onChange={(event) => setPasswords({ ...passwords, currentPassword: event.target.value })} required /></label>
        <label>New password<input type="password" autoComplete="new-password" value={passwords.newPassword} onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })} minLength="8" required /></label>
        <label>Confirm new password<input type="password" autoComplete="new-password" value={passwords.confirmPassword} onChange={(event) => setPasswords({ ...passwords, confirmPassword: event.target.value })} required /></label>
        <button className="ws-primary" type="submit" disabled={busy}><FiSave /> Update password</button>
      </form>
    </section>
    {user?.role === "instructor" && <section className="ws-card">
      <div className="ws-card-title"><FiUser /><div><h2>Student records</h2><p>Update details for students enrolled under you.</p></div></div>
      <label className="ws-student-select">Choose an enrolled student<select value={studentId} onChange={(event) => setStudentId(event.target.value)}><option value="">Select student</option>{students.filter((item) => item.status === "selected" || item.status === "enrolled").map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      {selectedStudent && (studentProfile ? <form className="ws-form" onSubmit={(event) => save(event, async () => {
        await db.updateInstructorStudentProfile(user, selectedStudent.id, { fullName: studentProfile.name, email: studentProfile.email, fatherName: studentProfile.fatherName || "", contactNumber: studentProfile.contactNumber || "", education: studentProfile.education || "" });
        if (!user.preview) await refreshUser();
      })}>
        <label>Student full name<input value={studentProfile.name || ""} onChange={(event) => setStudentProfile({ ...studentProfile, name: event.target.value })} required /></label>
        <label>Student email<input type="email" value={studentProfile.email || ""} onChange={(event) => setStudentProfile({ ...studentProfile, email: event.target.value })} required /></label>
        <label>Father's name<input value={studentProfile.fatherName || ""} onChange={(event) => setStudentProfile({ ...studentProfile, fatherName: event.target.value })} required /></label>
        <label>Contact number<input value={studentProfile.contactNumber || ""} onChange={(event) => setStudentProfile({ ...studentProfile, contactNumber: event.target.value })} required /></label>
        <label>Education<input value={studentProfile.education || ""} onChange={(event) => setStudentProfile({ ...studentProfile, education: event.target.value })} /></label>
        <button className="ws-primary" type="submit" disabled={busy}><FiSave /> Save student details</button>
      </form> : <p className="ws-readonly">Loading student details…</p>)}
    </section>}
  </main>;
}
