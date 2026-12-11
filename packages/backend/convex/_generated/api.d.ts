/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as attempts from "../attempts.js";
import type * as catalog from "../catalog.js";
import type * as crons from "../crons.js";
import type * as entitlements from "../entitlements.js";
import type * as entitlementsNode from "../entitlementsNode.js";
import type * as http from "../http.js";
import type * as learners from "../learners.js";
import type * as learnersNode from "../learnersNode.js";
import type * as model_access from "../model/access.js";
import type * as model_auth from "../model/auth.js";
import type * as model_tutor from "../model/tutor.js";
import type * as model_voiceUsage from "../model/voiceUsage.js";
import type * as progress from "../progress.js";
import type * as tutorAudio from "../tutorAudio.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  attempts: typeof attempts;
  catalog: typeof catalog;
  crons: typeof crons;
  entitlements: typeof entitlements;
  entitlementsNode: typeof entitlementsNode;
  http: typeof http;
  learners: typeof learners;
  learnersNode: typeof learnersNode;
  "model/access": typeof model_access;
  "model/auth": typeof model_auth;
  "model/tutor": typeof model_tutor;
  "model/voiceUsage": typeof model_voiceUsage;
  progress: typeof progress;
  tutorAudio: typeof tutorAudio;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
