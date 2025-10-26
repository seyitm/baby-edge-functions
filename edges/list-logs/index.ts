import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
serve(async (req)=>{
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: corsHeaders
    });
  }
  try {
    const { baby_id } = await req.json();
    if (!baby_id) return new Response(JSON.stringify({
      error: "baby_id is required"
    }), {
      status: 400,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json"
      }
    });
    const supabase = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_ANON_KEY"), {
      global: {
        headers: {
          Authorization: req.headers.get("Authorization")
        }
      }
    });
    const { data: { user }, error: uErr } = await supabase.auth.getUser();
    if (uErr || !user) return new Response("Unauthorized", {
      status: 401
    });
    // Verify that the user has access to this baby
    const { error: babyError } = await supabase.from('babies').select('id').eq('id', baby_id).eq('user_id', user.id).single();
    if (babyError) {
      return new Response(JSON.stringify({
        error: "Forbidden"
      }), {
        status: 403,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json"
        }
      });
    }
    const { data, error } = await supabase.from("logs").select("*").eq("baby_id", baby_id).order("created_at", {
      ascending: false
    });
    if (error) throw error;
    return new Response(JSON.stringify({
      logs: data
    }), {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json"
      }
    });
  } catch (e) {
    return new Response(JSON.stringify({
      error: String(e?.message ?? e)
    }), {
      status: 500,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json"
      }
    });
  }
});
