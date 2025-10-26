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
    const newLogData = await req.json();
    const { baby_id } = newLogData;
    if (!baby_id) {
      return new Response(JSON.stringify({
        error: "baby_id is required"
      }), {
        status: 400,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json"
        }
      });
    }
    // Check if the user has access to this baby
    const { data: baby, error: babyError } = await supabase.from('babies').select('id').eq('id', baby_id).eq('user_id', user.id).single();
    if (babyError || !baby) {
      return new Response("Forbidden", {
        status: 403
      });
    }
    const { data, error } = await supabase.from("logs").insert(newLogData).select("*").single();
    if (error) throw error;
    return new Response(JSON.stringify({
      log: data
    }), {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json"
      },
      status: 200
    });
  } catch (e) {
    return new Response(JSON.stringify({
      error: String(e?.message ?? e)
    }), {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json"
      },
      status: 500
    });
  }
});
