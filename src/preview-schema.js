import m0 from "../migrations/0001_initial.sql";
import m1 from "../migrations/0002_prevent_duplicate_bids.sql";
import m2 from "../migrations/0003_unique_post_views.sql";
import m3 from "../migrations/0004_normalize_identity_columns.sql";
import m4 from "../migrations/0005_api_rate_limits.sql";
import m5 from "../migrations/0006_post_reports.sql";
import m6 from "../migrations/0007_admin_audit_log.sql";
import m7 from "../migrations/0008_bid_statistics_index.sql";
import m8 from "../migrations/0009_post_currency.sql";
import m9 from "../migrations/0010_exact_money_minor_units.sql";
import m10 from "../migrations/0011_stable_discovery_pagination.sql";
import m11 from "../migrations/0012_discovery_filter_indexes.sql";
import m12 from "../migrations/0013_post_comments.sql";
import m13 from "../migrations/0014_valuation_history_index.sql";
import m14 from "../migrations/0015_market_intelligence_indexes.sql";
import m15 from "../migrations/0016_creator_ownership.sql";
import m16 from "../migrations/0017_comment_reactions.sql";
import m17 from "../migrations/0018_comment_reports.sql";
import m18 from "../migrations/0019_creator_public_profiles.sql";
import m19 from "../migrations/0020_post_media.sql";
import m20 from "../migrations/0021_saved_posts.sql";
import m21 from "../migrations/0022_creator_follows.sql";
import m22 from "../migrations/0023_post_media_gallery.sql";
import m23 from "../migrations/0024_creator_analytics_time_index.sql";
import m24 from "../migrations/0025_creator_feed_index.sql";
import m25 from "../migrations/0026_creator_comment_replies.sql";
import m26 from "../migrations/0027_creator_notifications.sql";
import m27 from "../migrations/0028_comment_thread_indexes.sql";
import m28 from "../migrations/0029_notification_order_index.sql";
import m29 from "../migrations/0030_creator_valuation_reveals.sql";
import m30 from "../migrations/0031_unique_reveal_notifications.sql";
import m31 from "../migrations/0032_active_creator_count_index.sql";
import m32 from "../migrations/0033_creator_follow_mutes.sql";
import m33 from "../migrations/0034_restore_notification_order_index.sql";
import m34 from "../migrations/0035_creator_public_discovery_index.sql";
import m35 from "../migrations/0036_creator_unread_comment_notification_unique.sql";
import m36 from "../migrations/0037_reusable_post_media_assets.sql";
import m37 from "../migrations/0038_media_deletion_tombstones.sql";
import m38 from "../migrations/0039_creator_pause_state.sql";
import m39 from "../migrations/0040_voter_estimate_history.sql";

import m40 from "../migrations/0041_creator_outcomes.sql";

import m41 from "../migrations/0042_post_evidence.sql";

import m42 from "../migrations/0043_saved_watch_state.sql";

import m43 from "../migrations/0044_post_intents.sql";
import m44 from "../migrations/0045_owner_credentials.sql";
import m45 from "../migrations/0046_discussion_inbox.sql";
import m46 from "../migrations/0047_interest_details.sql";
import m47 from "../migrations/0048_search_alerts.sql";
import m48 from "../migrations/0049_blind_estimate_notes.sql";
import m49 from "../migrations/0050_creator_experiments.sql";
import m50 from "../migrations/0051_post_taxonomy.sql";
import m51 from "../migrations/0052_practice_context.sql";
import m52 from "../migrations/0053_valuation_factors.sql";
import m53 from "../migrations/0054_price_duels.sql";
import m54 from "../migrations/0055_topic_recent_index.sql";
import m55 from "../migrations/0056_value_museum.sql";
import m56 from "../migrations/0057_museum_tour_consent.sql";

import m57 from "../migrations/0058_life_notes.sql";
import m58 from "../migrations/0059_life_circles.sql";
import m59 from "../migrations/0060_life_editorial_covers.sql";

import m60 from "../migrations/0061_choice_tags.sql";
import m61 from "../migrations/0062_life_share_consent.sql";
import m62 from "../migrations/0063_life_field_subject.sql";

export default [
  ["0001_initial.sql", m0],
  ["0002_prevent_duplicate_bids.sql", m1],
  ["0003_unique_post_views.sql", m2],
  ["0004_normalize_identity_columns.sql", m3],
  ["0005_api_rate_limits.sql", m4],
  ["0006_post_reports.sql", m5],
  ["0007_admin_audit_log.sql", m6],
  ["0008_bid_statistics_index.sql", m7],
  ["0009_post_currency.sql", m8],
  ["0010_exact_money_minor_units.sql", m9],
  ["0011_stable_discovery_pagination.sql", m10],
  ["0012_discovery_filter_indexes.sql", m11],
  ["0013_post_comments.sql", m12],
  ["0014_valuation_history_index.sql", m13],
  ["0015_market_intelligence_indexes.sql", m14],
  ["0016_creator_ownership.sql", m15],
  ["0017_comment_reactions.sql", m16],
  ["0018_comment_reports.sql", m17],
  ["0019_creator_public_profiles.sql", m18],
  ["0020_post_media.sql", m19],
  ["0021_saved_posts.sql", m20],
  ["0022_creator_follows.sql", m21],
  ["0023_post_media_gallery.sql", m22],
  ["0024_creator_analytics_time_index.sql", m23],
  ["0025_creator_feed_index.sql", m24],
  ["0026_creator_comment_replies.sql", m25],
  ["0027_creator_notifications.sql", m26],
  ["0028_comment_thread_indexes.sql", m27],
  ["0029_notification_order_index.sql", m28],
  ["0030_creator_valuation_reveals.sql", m29],
  ["0031_unique_reveal_notifications.sql", m30],
  ["0032_active_creator_count_index.sql", m31],
  ["0033_creator_follow_mutes.sql", m32],
  ["0034_restore_notification_order_index.sql", m33],
  ["0035_creator_public_discovery_index.sql", m34],
  ["0036_creator_unread_comment_notification_unique.sql", m35],
  ["0037_reusable_post_media_assets.sql", m36],
  ["0038_media_deletion_tombstones.sql", m37],
  ["0039_creator_pause_state.sql", m38],
  ["0040_voter_estimate_history.sql", m39],
  ["0041_creator_outcomes.sql", m40],
  ["0042_post_evidence.sql", m41],
  ["0043_saved_watch_state.sql", m42],
  ["0044_post_intents.sql", m43],
  ["0045_owner_credentials.sql", m44],
  ["0046_discussion_inbox.sql", m45],
  ["0047_interest_details.sql", m46],
  ["0048_search_alerts.sql", m47],
  ["0049_blind_estimate_notes.sql", m48],
  ["0050_creator_experiments.sql", m49],
  ["0051_post_taxonomy.sql", m50],
  ["0052_practice_context.sql", m51],
  ["0053_valuation_factors.sql", m52],
  ["0054_price_duels.sql", m53],
  ["0055_topic_recent_index.sql", m54],
  ["0056_value_museum.sql", m55],
  ["0057_museum_tour_consent.sql", m56],
  ["0058_life_notes.sql", m57],
  ["0059_life_circles.sql", m58],
  ["0060_life_editorial_covers.sql", m59],
  ["0061_choice_tags.sql", m60],
  ["0062_life_share_consent.sql", m61],
  ["0063_life_field_subject.sql", m62],
];
