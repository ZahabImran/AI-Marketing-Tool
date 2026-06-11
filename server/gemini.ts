/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Router } from "express";
import { GoogleGenAI } from "@google/genai";
import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";

const router = Router();

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY!,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Lazy loader for Anthropic client to prevent crashes if key is omitted on startup
let anthropicClient: Anthropic | null = null;
function getAnthropicClient(): Anthropic {
  if (!anthropicClient) {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) {
      throw new Error("ANTHROPIC_API_KEY environment variable is missing. Please add a valid key inside Settings > Secrets to utilize Claude.");
    }
    anthropicClient = new Anthropic({ apiKey: key });
  }
  return anthropicClient;
}

// Lazy loader for standard OpenAI client
let openaiClient: OpenAI | null = null;
function getOpenAIClient(): OpenAI {
  if (!openaiClient) {
    const key = process.env.OPENAI_API_KEY;
    if (!key) {
      throw new Error("OPENAI_API_KEY environment variable is missing. Please add a valid key inside Settings > Secrets to utilize DALL-E.");
    }
    openaiClient = new OpenAI({ apiKey: key });
  }
  return openaiClient;
}

// Lazy loader for Azure OpenAI client (Bing Enterprise Image Creator backend)
let azureOpenaiClient: OpenAI | null = null;
function getAzureOpenAIClient(): OpenAI {
  if (!azureOpenaiClient) {
    const key = process.env.AZURE_OPENAI_API_KEY;
    const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
    if (!key || !endpoint) {
      throw new Error("Azure OpenAI credentials (AZURE_OPENAI_API_KEY and AZURE_OPENAI_ENDPOINT) are missing. Please configure them in Settings > Secrets to enable Bing Image Creator.");
    }
    azureOpenaiClient = new OpenAI({
      apiKey: key,
      baseURL: `${endpoint.replace(/\/$/, "")}/openai/deployments/${process.env.AZURE_OPENAI_DEPLOYMENT || "dall-e-3"}`,
      defaultQuery: { "api-version": "2024-02-01" },
      defaultHeaders: { "api-key": key },
    });
  }
  return azureOpenaiClient;
}

router.post("/generate-brief", async (req, res) => {
  const { 
    name, 
    objective, 
    budget, 
    budgetType, 
    targeting, 
    creative 
  } = req.body;

  try {
    const prompt = `
      You are a senior Meta Ads strategist. Generate a structured campaign brief for the following campaign setup:
      
      Campaign Name: ${name}
      Objective: ${objective}
      Budget: ${budget} (${budgetType})
      
      Targeting: ${JSON.stringify(targeting)}
      Creative: ${JSON.stringify(creative)}
      
      The brief should include:
      1. STRATEGIC SUMMARY: Why this setup will work or where it might fail.
      2. AUDIENCE INSIGHTS: Deep dive into the targeting selection.
      3. AD COPY REFINEMENT: Suggest 3 variations of headlines and primary text based on provided creative.
      4. KPI EXPECTATIONS: What metrics should we look for?
      
      Return the brief in professionally formatted Markdown.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
    });

    res.json({ brief: response.text });
  } catch (error: any) {
    console.error("Gemini Brief Generation Error:", error);
    res.status(500).json({ error: error.message });
  }
});

router.post("/generate-copy", async (req, res) => {
  const { campaignName, objective, description, tone = "Professional", provider = "gemini", model } = req.body;
  if (!description) {
    return res.status(400).json({ error: "Context description is required" });
  }

  const prompt = `
    You are a professional Meta Ads copywriter and marketing strategist. 
    Generate a set of high-converting Meta Ads copy structures based on the following context:
    
    Campaign Name: ${campaignName || "Untitled Campaign"}
    Campaign Objective: ${objective || "OUTCOME_LEADS"}
    Product/Service Description: "${description}"
    Target Tone of Voice: ${tone}
    
    Please generate:
    1. PRIMARY TEXT: Suggest 3 distinct variations of primary body texts (e.g. 1 Short & Direct, 1 Storytelling/Benefit-led, 1 Problem-Agitate-Solve).
    2. HEADLINES: Suggest 4 highly engaging, click-worthy headlines (under 40 characters).
    3. DESCRIPTION LINE: Suggest 2 sleek description text variations shown below the headline.
    4. CALL-TO-ACTION (CTA) RECOMMENDATION: Which CTA button (e.g., "Learn More", "Sign Up", "Get Quote") fits this best and why.
    
    Return your suggestions formatted in clean, elegant Markdown. Include clear headings and dividers between suggestions.
  `;

  try {
    if (provider === "claude") {
      const client = getAnthropicClient();
      const selectedModel = model || "claude-3-5-sonnet-latest";
      const message = await client.messages.create({
        model: selectedModel,
        max_tokens: 4000,
        messages: [{ role: "user", content: prompt }],
      });
      const firstBlock = message.content?.[0];
      if (firstBlock && firstBlock.type === "text") {
        res.json({ copy: firstBlock.text });
      } else {
        throw new Error("Anthropic API returned an unexpected or non-text response content block.");
      }
    } else {
      // Default: Gemini
      const selectedModel = model || "gemini-3.5-flash";
      const response = await ai.models.generateContent({
        model: selectedModel,
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      });

      res.json({ copy: response.text });
    }
  } catch (error: any) {
    console.error("AI Copy Generation Error:", error);
    let friendlyMessage = error.message;
    if (provider === "claude" && (friendlyMessage.includes("API key") || friendlyMessage.includes("401"))) {
      friendlyMessage = "Missing or invalid ANTHROPIC_API_KEY. Please set a correct key under Settings > Secrets to generate copies using Claude.";
    }
    res.status(500).json({ error: friendlyMessage });
  }
});

router.post("/generate-image", async (req, res) => {
  const { prompt, aspectRatio = "1:1", model = "gemini-2.5-flash-image", useClaudeRefiner = false, claudeModel = "claude-3-5-sonnet-latest" } = req.body;
  if (!prompt) {
    return res.status(400).json({ error: "Prompt is required" });
  }

  try {
    let finalPrompt = prompt;

    if (useClaudeRefiner) {
      try {
        const client = getAnthropicClient();
        const refinementPrompt = `
          You are an expert creative director and prompt engineer for commercial marketing image generators (like Stable Diffusion, Midjourney, and Google Imagen). 
          Your task is to take the user's raw idea and expand it into a beautiful, highly detailed, visually descriptive prompt.

          User's Raw Idea: "${prompt}"
          Image Aspect Ratio desired: ${aspectRatio}

          Please write ONLY the final expanded image generator prompt. Do NOT include any intro, outro, feedback, comments, explanations, markdown formatting or conversational noise. Just write the highly descriptive, detailed aesthetic prompt optimized for lighting, rich camera focus, composition, textures, colors, and design theme.
        `;

        const message = await client.messages.create({
          model: claudeModel,
          max_tokens: 1000,
          messages: [{ role: "user", content: refinementPrompt }],
        });

        const firstBlock = message.content?.[0];
        if (firstBlock && firstBlock.type === "text") {
          finalPrompt = firstBlock.text.trim();
          console.log("Claude Expanded Prompt Successfully:", finalPrompt);
        }
      } catch (err: any) {
        throw new Error(`Claude Prompt Enhancement Error: ${err.message}. Ensure ANTHROPIC_API_KEY is correctly set in Settings > Secrets.`);
      }
    }

    let imageUrl = "";

    if (model.startsWith("dall-e-") || model === "bing-dall-e-3" || model === "azure-dall-e-3") {
      const isAzure = model === "bing-dall-e-3" || model === "azure-dall-e-3";
      const client = isAzure ? getAzureOpenAIClient() : getOpenAIClient();
      
      let currentModel = isAzure ? undefined : model;
      let size: any = "1024x1024";
      if (currentModel === "dall-e-2") {
        size = "1024x1024";
      } else {
        if (aspectRatio === "16:9") {
          size = "1792x1024";
        } else if (aspectRatio === "9:16") {
          size = "1024x1792";
        } else {
          size = "1024x1024";
        }
      }

      let response;
      try {
        response = await client.images.generate({
          model: currentModel,
          prompt: finalPrompt,
          n: 1,
          size: size,
          response_format: "b64_json",
        });
      } catch (openAiErr: any) {
        console.warn("First DALL-E attempt failed, checking fallback:", openAiErr);
        
        // Auto fallback from DALL-E 2 to DALL-E 3 if DALL-E 2 is missing/disallowed
        if (currentModel === "dall-e-2" && openAiErr.message && (openAiErr.message.includes("does not exist") || openAiErr.message.includes("not found") || openAiErr.message.includes("dall-e-2"))) {
          console.log("DALL-E 2 not available. Gracefully upgrading request to DALL-E 3...");
          try {
            response = await client.images.generate({
              model: "dall-e-3",
              prompt: finalPrompt,
              n: 1,
              size: "1024x1024",
              response_format: "b64_json",
            });
          } catch (nestedErr: any) {
            console.warn("Upgraded DALL-E 3 with b64_json failed. Trying without response_format...");
            response = await client.images.generate({
              model: "dall-e-3",
              prompt: finalPrompt,
              n: 1,
              size: "1024x1024",
            });
          }
        } else if (openAiErr.message && (openAiErr.message.includes("response_format") || openAiErr.message.includes("parameter") || openAiErr.status === 400)) {
          console.log("Retrying DALL-E image request without 'response_format' parameter...");
          response = await client.images.generate({
            model: currentModel,
            prompt: finalPrompt,
            n: 1,
            size: size,
          });
        } else {
          throw openAiErr;
        }
      }

      const base64Bytes = response.data?.[0]?.b64_json;
      if (base64Bytes) {
        imageUrl = `data:image/png;base64,${base64Bytes}`;
      } else if (response.data?.[0]?.url) {
        imageUrl = response.data[0].url;
      } else {
        throw new Error("No image data returned from DALL-E.");
      }
    } else if (model.startsWith("imagen-")) {
      // Imagen model logic
      const response = await ai.models.generateImages({
        model: model,
        prompt: finalPrompt,
        config: {
          numberOfImages: 1,
          outputMimeType: "image/jpeg",
          aspectRatio: aspectRatio,
        },
      });

      if (response.generatedImages?.[0]?.image?.imageBytes) {
        const base64Bytes = response.generatedImages[0].image.imageBytes;
        imageUrl = `data:image/jpeg;base64,${base64Bytes}`;
      } else {
        throw new Error("No image data returned from the Imagen model.");
      }
    } else {
      // Nano banana series model logic (gemini-2.5-flash-image, gemini-3.1-flash-image, etc.)
      const config: any = {
        imageConfig: {
          aspectRatio: aspectRatio,
        }
      };

      // Set image quality size if using high-quality models
      if (model === "gemini-3.1-flash-image" || model === "gemini-3-pro-image") {
        config.imageConfig.imageSize = "1K";
      }

      const response = await ai.models.generateContent({
        model: model,
        contents: {
          parts: [
            {
              text: finalPrompt,
            },
          ],
        },
        config: config,
      });

      let base64EncodeString = "";
      if (response.candidates?.[0]?.content?.parts) {
        for (const part of response.candidates[0].content.parts) {
          if (part.inlineData?.data) {
            base64EncodeString = part.inlineData.data;
            break;
          }
        }
      }

      if (!base64EncodeString) {
        throw new Error("No image was generated by the nano-banana model.");
      }

      imageUrl = `data:image/jpeg;base64,${base64EncodeString}`;
    }

    res.json({ imageUrl, refinedPrompt: useClaudeRefiner ? finalPrompt : undefined });
  } catch (error: any) {
    console.error("Image Generation Error:", error);
    let friendlyMessage = error.message || "An unexpected error occurred during image generation.";
    
    // Check for OpenAI / DALL-E specific error cases
    if (friendlyMessage.includes("dall-e-3") && (friendlyMessage.includes("does not exist") || friendlyMessage.includes("not found"))) {
      friendlyMessage = "DALL-E 3 access is restricted by OpenAI. This error ('The model dall-e-3 does not exist') usually indicates your OpenAI account is on 'Tier 0' (no credits purchased yet) or has a $0.00 balance. To unlock DALL-E 3, please deposit/purchase at least $5.00 of API credits on the OpenAI Billing dashboard (https://platform.openai.com/settings/organization/billing).";
    } else if (friendlyMessage.includes("dall-e-2") && (friendlyMessage.includes("does not exist") || friendlyMessage.includes("not found"))) {
      friendlyMessage = "DALL-E 2 access is restricted. Newer OpenAI developer accounts are prevented from using legacy models. Please select 'DALL-E 3' instead and ensure you have purchased API credits on your OpenAI developer balance.";
    } else if (friendlyMessage.includes("insufficient_quota") || friendlyMessage.includes("exceeded your current quota") || friendlyMessage.includes("billing value") || friendlyMessage.includes("billing rate") || friendlyMessage.includes("credit limit")) {
      friendlyMessage = "Insufficient OpenAI account balance: Your key has zero credit or the billing limit has been hit. Please top up your developer credits at https://platform.openai.com/settings/organization/billing";
    } else if (friendlyMessage.includes("invalid_api_key") || friendlyMessage.includes("Incorrect API key") || friendlyMessage.includes("401 Invalid API Key")) {
      friendlyMessage = "The OpenAI API key provided is invalid or has been revoked. Please verify and re-save your 'OPENAI_API_KEY' secret under 'Settings > Secrets' inside Google AI Studio.";
    } else if (friendlyMessage.includes("Permission denied") || friendlyMessage.includes("insufficient authentication scopes") || friendlyMessage.includes("Prediction Service")) {
      friendlyMessage = "API Key Limitation: Google GenAI Image Generation capability lacks permissions under the current free tier/scope inside standard workspace API key. Try upgrading your API key, or ensure full Gemini billing access is active.";
    } else if (friendlyMessage.includes("API_KEY_INVALID") || friendlyMessage.includes("API key not found")) {
      friendlyMessage = "Invalid or missing GEMINI_API_KEY in the workspace runtime. Please setup correct key under Settings > Secrets.";
    }
    
    res.status(500).json({ error: friendlyMessage });
  }
});

export default router;
