import AdminProfile from "@/components/pages/profile-page-components/AdminProfile";

export const metadata = {
  title: "Profile | Admin Dashboard",
  description: "View and manage your profile details.",
};

export default function ProfilePage() {
  return (
    <div className="w-full space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-golden-dark">My Profile</h2>
        <p className="text-sm text-muted-foreground">Your account details and password.</p>
      </div>
      <AdminProfile />
    </div>
  );
}
