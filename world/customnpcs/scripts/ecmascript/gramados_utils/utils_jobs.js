load("world/customnpcs/scripts/ecmascript/gramados_utils/utils_files.js");
load("world/customnpcs/scripts/ecmascript/gramados_utils/utils_general.js");

var CONFIG_PATH = "world/customnpcs/scripts/data/jobs_data.json";
var JOBS_DATA_PATH = "world/customnpcs/scripts/data_auto/jobs.json";
var TICKS_PER_MONTH = 20 * 60 * 60 * 24 * 30; // 51,840,000 ticks ≈ 30 real-world days

/**
 * Gets the job name by its ID.
 * @param {number} jobId - The job ID.
 * @returns {string|null} - The job name or null if not found.
 */
function getJobName(jobId) {
    var cfg = loadJson(CONFIG_PATH);
    if (!cfg || !cfg.Jobs) return null;
    for (var i = 0; i < cfg.Jobs.length; i++) {
        if (cfg.Jobs[i].JobID === jobId) {
            return cfg.Jobs[i].JobName || cfg.Jobs[i].Title || null;
        }
    }
    return null;
}

/**
 * Gets the job title by its ID.
 * @param {number} jobId - The job ID.
 * @returns {string|null} - The job title or null if not found.
 */
function getJobTitle(jobId) {
    var cfg = loadJson(CONFIG_PATH);
    if (!cfg || !cfg.Jobs) return null;
    for (var i = 0; i < cfg.Jobs.length; i++) {
        if (cfg.Jobs[i].JobID === jobId) {
            return cfg.Jobs[i].Title || cfg.Jobs[i].JobName || null;
        }
    }
    return null;
}

/**
 * Returns the job object by ID from config.
 * @param {number} jobId
 * @returns {Object|null} The job object or null if not found.
 */
function getJobById(jobId) {
    var cfg = loadJson(CONFIG_PATH);
    if (!cfg || !cfg.Jobs) return null;
    for (var i = 0; i < cfg.Jobs.length; i++) {
        var id = cfg.Jobs[i].JobID || cfg.Jobs[i].JobId;
        if (id === jobId) return cfg.Jobs[i];
    }
    return null;
}

/**
 * Preferred display label for a job: Title if present, else JobName.
 * @param {number} jobId
 * @returns {string|null}
 */
function getJobDisplayTitle(jobId) {
    var job = getJobById(jobId);
    if (!job) return null;
    return job.Title || job.JobName || null;
}

/**
 * Gets the job ID by its name.
 * @param {string} jobName - The job name.
 * @returns {number|null} - The job ID or null if not found.
 */
function getJobId(jobName) {
    var cfg = loadJson(CONFIG_PATH);
    if (!cfg || !cfg.Jobs) return null;
    for (var i = 0; i < cfg.Jobs.length; i++) {
        var name = cfg.Jobs[i].JobName || cfg.Jobs[i].Title;
        if (name === jobName) {
            return cfg.Jobs[i].JobID || cfg.Jobs[i].JobId;
        }
    }
    return null;
}

/**
 * Checks if a job has a specific tag.
 * @param {number} jobId - The job ID.
 * @param {string} tag - The tag to check for.
 * @returns {boolean} - True if the job has the tag, false otherwise.
 */
function hasTag(jobId, tag) {
    var cfg = loadJson(CONFIG_PATH);
    if (!cfg || !cfg.Jobs) return false;
    for (var i = 0; i < cfg.Jobs.length; i++) {
        var job = cfg.Jobs[i];
        var id = job.JobID || job.JobId;
        if (id === jobId) {
            var tags = job.Tags || [];
            return Array.isArray(tags) ? tags.indexOf(tag) !== -1 : false;
        }
    }
    return false;
}

/**
 * Checks if the player has at least one job with a given tag.
 * @param {IPlayer} player - The player object.
 * @param {string} tag - The tag to check for.
 * @returns {boolean} - True if the player has at least one job with the tag, false otherwise.
 */
function playerHasJobWithTag(player, tag) {
    // tellPlayer(player, "&f:check_mark: Checking if you have the job with tag: " + tag);
    var valid_ids = getJobIdsWithTag(tag);
    // tellPlayer(player, "&f:check_mark: Jobs with tag '" + tag + "': " + valid_ids.join(", "));
    // tellPlayer(player, "&f:check_mark: Found " + valid_ids.length + " job IDs with tag: " + tag);
    for (var i = 0; i < valid_ids.length; i++) {
        // tellPlayer(player, "&f:check_mark: Checking job ID: " + valid_ids[i]);
        var id = valid_ids[i];
        // convert to int if it's a string
        if (typeof id === "string") {
            id = parseInt(id);
        }
        if (player.hasReadDialog(id)) {
            // tellPlayer(player, "&a:check_mark: You have the job with tag: " + tag);
            return true;
        }
    }
    return false;
}

/**
 * Returns all job IDs that have a given tag.
 * @param {string} tag - The tag to search for.
 * @returns {number[]} - An array of job IDs that have the given tag.
 */
function getJobIdsWithTag(tag) {
    var cfg = loadJson(CONFIG_PATH);
    var jobIds = [];
    if (!cfg || !cfg.Jobs) return jobIds;
    for (var i = 0; i < cfg.Jobs.length; i++) {
        var tags = cfg.Jobs[i].Tags || [];
        if (Array.isArray(tags) && tags.indexOf(tag) !== -1) {
            jobIds.push(cfg.Jobs[i].JobID || cfg.Jobs[i].JobId);
        }
    }
    return jobIds;
}

function getAllJobs() {
    var cfg = loadJson(CONFIG_PATH);
    var job_list = [];
    for (var i = 0; i < cfg.Jobs.length; i++) {
        var job = cfg.Jobs[i];
        job_list.push({
            ID: job.JobID,
            Title: job.Title,
        });
    }
    return job_list;
}

function getAllTags() {
    var cfg = loadJson(CONFIG_PATH);
    var tag_list = [];
    for (var i = 0; i < cfg.Tags.length; i++) {
        var tag = cfg.Tags[i];
        tag_list.push({
            ID: tag.TagID,
            Title: tag.Title,
        });
    }
    return tag_list;
}

function getAllJobsAndTags() {
    var cfg = loadJson(CONFIG_PATH);
    var combined_list = [];
    for (var i = 0; i < cfg.Jobs.length; i++) {
        var job = cfg.Jobs[i];
        combined_list.push({
            id: job.JobID,
            title: job.Title,
            type: "Job"
        });
    }
    for (var j = 0; j < cfg.Tags.length; j++) {
        var tag = cfg.Tags[j];
        combined_list.push({
            id: tag.TagID,
            title: tag.Title,
            type: "Tag"
        });
    }
    return combined_list;
}

// ===================== Dialog helpers (centralized) =====================

/**
 * Ensure that, when a job is granted, the player has the job's join dialog and all tag join dialogs,
 * and that lock/quit dialogs for the job and its tags are removed.
 * This is safe to call multiple times (idempotent behavior).
 * @param {IPlayer} player
 * @param {Object} jobDef - A job object from config.json (must contain JobID, JobLock, JobQuit and can contain Tags)
 */
function ensureJobAndTagDialogsOnGrant(player, jobDef) {
    var cfg = loadJson(CONFIG_PATH);
    applyJobIds(player, jobDef.JobID, jobDef.JobQuit, jobDef.JobLock);

    if (jobDef.Tags) {
        for (var i = 0; i < jobDef.Tags.length; i++) {
            var tag_name = jobDef.Tags[i];
            var tag_object = cfg.Tags[tag_name];
            if (tag_object) {
                applyJobIds(player, tag_object.TagID, tag_object.TagQuit, tag_object.TagLock);
            }
        }
    }
}

function applyJobIds(player, jobID, jobQuit, jobLock) {
    player.addDialog(jobID);
    player.removeDialog(jobQuit);
    player.removeDialog(jobLock);
    // tellPlayer(player, "&a:check_mark: You have unlocked all " + tag_name + " related wholesales.");
}

/**
 * Checks if a player has previously held a specific job (by job ID) in their history.
 * @param {IPlayer} player - The player object.
 * @param {number} jobId - The job ID to look for in history.
 * @param {number} [months] - Optional. How many past months to search. If omitted, all history is searched.
 * @returns {boolean} - True if the player held the job in the specified period, false otherwise.
 */
function hadJobInHistory(player, jobId, months) {
    var world = player.getWorld();
    var data = loadJson(JOBS_DATA_PATH);
    var uuid = player.getUUID();
    if (!data || !data[uuid] || !data[uuid].JobHistory) return false;
    var history = data[uuid].JobHistory;
    var cutoff = (months !== undefined && months !== null)
        ? (world.getTotalTime() - months * TICKS_PER_MONTH)
        : null;
    for (var key in history) {
        var entry = history[key];
        var id = entry.JobID || entry.JobId;
        if (id !== jobId) continue;
        if (cutoff === null) return true;
        // Use EndTime if present, otherwise fall back to StartTime
        var refTime = (entry.EndTime !== undefined) ? entry.EndTime : entry.StartTime;
        if (refTime >= cutoff) return true;
    }
    return false;
}

/**
 * Checks if a player has previously held any job with a given tag in their history.
 * @param {IPlayer} player - The player object.
 * @param {string} tag - The tag to look for in history.
 * @param {number} [months] - Optional. How many past months to search. If omitted, all history is searched.
 * @returns {boolean} - True if the player held a tagged job in the specified period, false otherwise.
 */
function hadTagInHistory(player, tag, months) {
    var tagJobIds = getJobIdsWithTag(tag);
    if (!tagJobIds || tagJobIds.length === 0) return false;
    for (var i = 0; i < tagJobIds.length; i++) {
        if (hadJobInHistory(player, tagJobIds[i], months)) return true;
    }
    return false;
}

/**
 * Computes the maximum number of jobs a player had at the same time.
 * Uses both archived JobHistory intervals and currently ActiveJobs starts.
 * @param {IPlayer} player - The player object.
 * @returns {number} - Peak concurrent jobs reached by this player.
 */
function getMaxJobsAccumulatedAtOnce(player) {
    var data = loadJson(JOBS_DATA_PATH);
    var uuid = player.getUUID();
    if (!data || !data[uuid]) return 0;

    var playerData = data[uuid];
    var history = playerData.JobHistory || {};
    var active = playerData.ActiveJobs || {};
    var events = [];
    var activeWithoutTime = 0;

    for (var historyKey in history) {
        var historyEntry = history[historyKey];
        if (historyEntry.StartTime !== undefined) {
            events.push({ time: historyEntry.StartTime, delta: 1 });
        }
        if (historyEntry.EndTime !== undefined) {
            events.push({ time: historyEntry.EndTime, delta: -1 });
        }
    }

    for (var activeKey in active) {
        var activeEntry = active[activeKey];
        if (activeEntry.StartTime !== undefined) {
            events.push({ time: activeEntry.StartTime, delta: 1 });
        } else {
            activeWithoutTime++;
        }
    }

    if (events.length === 0) {
        return Object.keys(active).length || activeWithoutTime;
    }

    events.sort(function (a, b) {
        if (a.time === b.time) {
            return a.delta - b.delta;
        }
        return a.time - b.time;
    });

    var current = 0;
    var peak = 0;
    for (var i = 0; i < events.length; i++) {
        current += events[i].delta;
        if (current > peak) {
            peak = current;
        }
    }

    return peak;
}

/**
 * Remove lock/quit dialogs for a job and its tags. Useful after archiving/removal, or to sanitize state.
 * Does not remove the job's join dialog nor tag join dialogs.
 * @param {IPlayer} player
 * @param {Object} jobDef - A job object from config.json
 */
function cleanupLockQuitForJobAndTags(player, jobDef) {
    var cfg = loadJson(CONFIG_PATH) || { Tags: {} };
    try {
        if (jobDef && jobDef.JobQuit !== undefined) player.removeDialog(jobDef.JobQuit);
        if (jobDef && jobDef.JobLock !== undefined) player.removeDialog(jobDef.JobLock);
        var tags = (jobDef && jobDef.Tags) || [];
        if (Array.isArray(tags)) {
            for (var i = 0; i < tags.length; i++) {
                var tname = tags[i];
                var t = cfg.Tags ? cfg.Tags[tname] : null;
                if (!t) continue;
                if (t.TagQuit !== undefined) player.removeDialog(t.TagQuit);
                if (t.TagLock !== undefined) player.removeDialog(t.TagLock);
            }
        }
    } catch (e) {
        // no-op
    }
}

function getAutoAssignPermsForJob(jobId, filter) {
    var cfg = loadJson(CONFIG_PATH);
    if (!cfg || !cfg.Jobs) return [];
    for (var i = 0; i < cfg.Jobs.length; i++) {
        var id = cfg.Jobs[i].JobID || cfg.Jobs[i].JobId;
        if (id === jobId) {
            var perms = cfg.Jobs[i].AutoAssignPerms || [];
            var filteredPerms = [];
            for (var j = 0; j < perms.length; j++) {
                var perm = perms[j];
                if (stringIncludes(perm, filter)) {
                    filteredPerms.push(perm);
                }
            }
            return filteredPerms;
        }
    }
    return [];
}

// Keep the first matching role in the job's configured region order.
function getJobRegionAccessType(player, job) {
    for (var i = 0; i < job.AutoAssignPerms.length; i++) {
        var region = job.AutoAssignPerms[i].replace(/^region_/, '');
        var role = getRegionAccessType(player.getName(), region);
        if (role) return role;
    }
    return null;
}

function getRegionNameThatGrantedJob(player, jobId) {
    var regions = getAutoAssignPermsForJob(jobId, "region_");
    var matches = [];
    for (var i = 0; i < regions.length; i++) {
        var name = regions[i].replace(/^region_/, '');
        var data = getRegionAccessData(name);
        if (isRegionOwner(player.getDisplayName(), data) || isRegionTrusted(player.getName(), data)) matches.push(name);
    }
    return matches;
}

// Current registered jobs, excluding historical jobs and tag-only dialogs.
function getPlayerActiveJobDefinitions(player) {
    var data = loadJson(JOBS_DATA_PATH);
    var record = data && data[player.getUUID()];
    var active = record && record.ActiveJobs;
    var result = [];
    if (!active) return result;
    for (var key in active) {
        var id = Number(active[key].JobID || key);
        var job = getJobById(id);
        if (job && player.hasReadDialog(id) &&
            (!job.JobQuit || !player.hasReadDialog(job.JobQuit))) result.push(job);
    }
    return result;
}

function playerHasRegisteredJobForMarket(player, marketName) {
    var jobs = getPlayerActiveJobDefinitions(player);
    for (var i = 0; i < jobs.length; i++) {
        if (jobs[i].Markets && jobs[i].Markets.indexOf(marketName) !== -1) return true;
    }
    return false;
}
