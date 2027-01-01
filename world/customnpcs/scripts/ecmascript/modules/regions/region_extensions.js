// Requirements control the next purchase. Only attachedTo grants live access.
function regionAddress(name) {
    return assembleRegionAddress(parseRegionName(name));
}

function isExtensionParent(data) {
    return data && data.saleType === 'buy' && !isRegionExtension(data);
}

function extensionCandidates(name) {
    var match = name.match(/^(.+[^_])Ext(?:_|$)/i);
    if (!match) return [];
    var prefix = match[1] + '_';
    return getAllRegions().filter(function (id) {
        return id.indexOf(prefix) === 0 && id.indexOf('_', prefix.length) < 0 &&
            !/Ext(?:_|$)/i.test(id) && isExtensionParent(loadRegionData(id));
    });
}

function suggestExtension(player, name) {
    if (!/Ext(?:_|$)/i.test(name)) return;
    var matches = extensionCandidates(name);
    var cmd = '!region extension ' + name + ' ';
    if (matches.length === 1) {
        player.getTempdata().put('region_link', JSON.stringify({name: name, parent: matches[0]}));
        tellPlayer(player, '&eDetected an extension of ' + regionAddress(matches[0]) +
            '&e. Link it? &a[Yes]{run_command:' + cmd + 'yes}&r &c[No]{run_command:' + cmd + 'no}');
    } else {
        tellPlayer(player, '&ePossible extension. Choose its requirement in &b[Sale Settings]{run_command:!region info ' + name + ' -showpage:sale}');
    }
}

function extensionSettings(region) {
    var data = region.data, cmd = '!region extension ' + region.name + ' ';
    var text = '';
    if (data.requiresRegion) text += '&6Requires ownership of &b' + data.requiresRegion + '\n';
    if (data.requiresJob) text += '&6Requires &b' + getJobDisplayTitle(data.requiresJob) + ' (#' + data.requiresJob + ')\n';
    if (data.attachedTo) return text + '&6Managed by &b[' + data.attachedTo + ']{run_command:!region info ' + data.attachedTo + '}\n';
    if (!data.owner && data.saleType === 'buy') {
        text += '&6Extension &b[Region]{suggest_command:' + cmd + 'region }&r &b[Job ID]{suggest_command:' + cmd + 'job }&r';
        if (isRegionExtension(data)) text += ' &c[Clear]{run_command:' + cmd + 'clear}';
        text += '\n';
    }
    getAllRegionEntries().forEach(function (entry) {
        var attached = entry.data.attachedTo === region.name;
        if (attached || entry.data.requiresRegion === region.name) {
            text += (attached ? '&aAttached' : '&7Dependent') + ' &b[' + entry.name + ']{run_command:!region info ' + entry.name + ' -showpage:sale}\n';
        }
    });
    return text;
}

function setExtensionRequirement(player, args) {
    var name = args.name, mode = args.mode, value = args.value;
    if (mode === 'yes' || mode === 'no') {
        var temp = player.getTempdata();
        var link = temp.has('region_link') && JSON.parse(temp.get('region_link'));
        if (!link || link.name !== name) return tellPlayer(player, '&eThis link prompt has expired.');
        temp.remove('region_link');
        if (mode === 'no') return tellPlayer(player, '&7Left unlinked.');
        mode = 'region';
        value = link.parent;
    }
    var data = loadRegionData(name);
    if (data.saleType !== 'buy' || data.owner || data.attachedTo || hasRegionDependents(name)) {
        return tellPlayer(player, '&cOnly unowned purchase plots without dependents can be linked or unlinked.');
    }
    delete data.requiresRegion;
    delete data.requiresJob;
    if (mode === 'region') {
        if (value === 'here') value = getRegionAtEntity(player);
        if (!value || value === name || !isExtensionParent(loadRegionData(value))) {
            return tellPlayer(player, '&cSelect a main property with purchase enabled.');
        }
        data.requiresRegion = value;
    } else if (mode === 'job') {
        var jobId = Number(value);
        if (!jobParents(jobId).length) return tellPlayer(player, '&cChoose a job granted by a main property.');
        data.requiresJob = jobId;
    } else if (mode !== 'clear') {
        return tellPlayer(player, '&eUse region <parent>, region here, job <id> or clear.');
    }
    saveRegionData(name, data);
    tellPlayer(player, '&aRequirement updated. &b[Sale Settings]{run_command:!region info ' + name + ' -showpage:sale}');
}

function jobParents(jobId) {
    return getAutoAssignPermsForJob(jobId, 'region_').map(function (id) {
        return id.slice(7);
    }).filter(function (name) {
        return isExtensionParent(loadRegionData(name));
    });
}

function eligibleParents(player, data) {
    if (data.requiresJob && !getPlayerActiveJobDefinitions(player).some(function (job) {
        return job.JobID === data.requiresJob;
    })) return [];
    var parents = data.requiresRegion ? [data.requiresRegion] : jobParents(data.requiresJob);
    return parents.filter(function (name) {
        var parent = loadRegionData(name);
        return isExtensionParent(parent) && isRegionOwner(player.getName(), parent);
    });
}

function extensionValue(plots) {
    return plots.reduce(function (total, plot) { return total + plot.data.salePrice; }, 0);
}

function confirmExtensionSale(player, region, plots, confirmation) {
    var amount = extensionValue(plots), price = region.data.salePrice;
    var temp = player.getTempdata(), key = 'region_listing';
    var quote = JSON.stringify([region.name, price, plots.map(function (p) { return [p.name, p.data.salePrice]; }).sort()]);
    if (confirmation === 'confirm' && temp.get(key) === quote) {
        temp.remove(key);
        return true;
    }
    temp.put(key, quote);
    tellPlayer(player, '&eList ' + regionAddress(region.name) + '&e for :money:' + getAmountCoin(price) + '?\n' +
        '&7You keep access until it sells. Gramados will then buy back ' + plots.length +
        ' extension(s) at their current value, now :money:' + getAmountCoin(amount) +
        '.\n&aExpected total :money:' + getAmountCoin(price + amount) +
        ' &a[Confirm]{run_command:!myRegion setForSale ' + region.name + ' true confirm}&r &c[Cancel]{run_command:!myRegion setForSale ' + region.name + ' true cancel}');
    return false;
}

function updatePropertyListing(region, plots) {
    region.data.updated = Date.now();
    saveRegionData(region.name, region.data);
    updateSaleSigns(region);
    plots.forEach(function (plot) {
        updateSaleSigns(plot);
        updateRegionSigns(plot.name);
    });
}

// Gramados funds the plots. The buyer only pays the property's own price.
function buyBackExtensions(owner, plots, reason) {
    if (!plots.length) return 0;
    var amount = extensionValue(plots);
    plots.forEach(function (plot) {
        var data = plot.data;
        delete data.attachedTo;
        data.owner = null;
        data.trusted = [];
        data.forSale = true;
        data.allBuild = data.allInteract = data.allAttack = false;
        data.flags = {noFallDamage: false};
        data.updated = Date.now();
        saveRegionData(plot.name, data);
    });
    addMoneyToPlayerPouchByName(owner, amount);
    logToJson('economy', 'region_buybacks', {
        timestamp: Date.now(), seller: owner, amount: amount, reason: reason,
        plots: plots.map(function (plot) { return {region: plot.name, price: plot.data.salePrice}; })
    });
    plots.forEach(function (plot) { updateSaleSigns(plot); });
    return amount;
}
