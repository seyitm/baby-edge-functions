import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
serve(async (req)=>{
  // Handle OPTIONS request
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: corsHeaders
    });
  }
  try {
    // Create Supabase client
    const supabase = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_ANON_KEY"), {
      global: {
        headers: {
          Authorization: req.headers.get("Authorization")
        }
      }
    });
    // Get user from session
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({
        error: "Unauthorized"
      }), {
        status: 401,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json"
        }
      });
    }
    // Get profile data from request body
    const profileData = await req.json();
    // Data validation (simple example)
    if (!profileData.username) {
      return new Response(JSON.stringify({
        error: "Username is required"
      }), {
        status: 400,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json"
        }
      });
    }
    // Prepare data for update/insert
    const profileContent = {
      // The 'username' from the request body will be saved to the 'display_name' column.
      display_name: profileData.username ?? null,
      updated_at: new Date().toISOString()
    };
    // First, check if a profile already exists.
    const { data: existingProfile, error: getError } = await supabase.from('profiles').select('id').eq('id', user.id).maybeSingle();
    if (getError) {
      console.error('Error checking for existing profile:', getError);
      throw getError;
    }
    let data, error;
    if (existingProfile) {
      // Profile exists, so update it.
      ({ data, error } = await supabase.from('profiles').update(profileContent).eq('id', user.id).select().single());
    } else {
      // Profile doesn't exist, so insert it.
      // The profiles table from the provided SQL also expects an email.
      ({ data, error } = await supabase.from('profiles').insert({
        id: user.id,
        email: user.email,
        ...profileContent
      }).select().single());
    }
    if (error) {
      console.error('Error during profile update/insert:', error);
      throw error;
    }
    // Return the updated profile
    return new Response(JSON.stringify({
      profile: data
    }), {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json"
      },
      status: 200
    });
  } catch (e) {
    console.error('Unexpected error in update-profile:', e);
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
