"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function setPasswordAction(form: FormData) {
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm_password") ?? "");
  if (password.length < 10 || password !== confirm) redirect("/set-password?error=Password%20must%20be%2010%20characters%20and%20both%20fields%20must%20match");
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login?error=Please%20open%20the%20invitation%20link%20again");
  const { error } = await supabase.auth.updateUser({ password });
  if (error) redirect("/set-password?error=Unable%20to%20update%20password");
  redirect("/login?message=Password%20created.%20Please%20sign%20in");
}
