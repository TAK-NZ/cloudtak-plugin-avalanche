import type { App } from 'vue';
import { defineComponent, h } from 'vue';
import type { PluginAPI, PluginInstance, PluginStatic } from '@tak-ps/cloudtak';
import { IconMountain } from '@tabler/icons-vue';
import AvalancheTab from './lib/AvalancheTab.vue';
import { TAB_KEY } from './lib/constants.ts';
import { tabsOf } from './lib/host.ts';
import { hasAvalanche } from './lib/parse.ts';
import { useHostTime } from './lib/hostTime.ts';

type TabFeature = { id: string; properties: Record<string, unknown> };

class AvalanchePlugin implements PluginInstance {
    api: PluginAPI;

    constructor(api: PluginAPI) {
        this.api = api;
    }

    async enable(): Promise<void> {
        const tabs = tabsOf(this.api);
        if (!tabs) {
            // Only the TAK-NZ fork of CloudTAK has marker tabs. There is nothing else this plugin could do
            console.warn('Avalanche: this CloudTAK has no marker tabs, so the Avalanche tab is not offered');
            return;
        }
        // A tab on the page of every avalanche region, in front of Details and open by default. The page is reached from the
        // map, the radial menu, a list and a link, and the tab is on all of them
        tabs.add({
            key: TAB_KEY,
            label: 'Avalanche',
            icon: IconMountain,
            position: 'first',
            default: true,
            match: (feature) => hasAvalanche(feature.properties),
            component: defineComponent({
                props: { feature: { type: Object, required: true } },
                setup: (props) => () => h(AvalancheTab, { feature: props.feature as TabFeature }),
            }),
        });
    }

    async disable(): Promise<void> {
        tabsOf(this.api)?.remove(TAB_KEY);
    }
}

const plugin: PluginStatic = {
    async install(_app: App, api: PluginAPI): Promise<PluginInstance> {
        useHostTime(api);
        return new AvalanchePlugin(api);
    },
};

export default plugin;
