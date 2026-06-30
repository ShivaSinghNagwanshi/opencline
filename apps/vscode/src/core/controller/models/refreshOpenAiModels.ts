import { StringArray } from "@shared/proto/cline/common"
import { OpenAiModelsRequest } from "@shared/proto/cline/models"
import type { AxiosRequestConfig } from "axios"
import axios from "axios"
import * as fs from "fs"
import * as path from "path"
import { parseProviderId } from "@/sdk/model-catalog/provider-id"
import { getAxiosSettings } from "@/shared/net"
import { Logger } from "@/shared/services/Logger"
import { Controller } from ".."

/**
 * Fetches available models from the OpenAI API
 * @param controller The controller instance
 * @param request Request containing the base URL and API key
 * @returns Array of model names
 */
export async function refreshOpenAiModels(controller: Controller, request: OpenAiModelsRequest): Promise<StringArray> {
	try {
		const providerConfig = controller.getProviderConfigStore().read(parseProviderId(request.providerId || "openai"))
		const baseUrl = request.baseUrl || providerConfig.baseUrl
		const apiKey = request.apiKey || providerConfig.apiKey

		if (!baseUrl) {
			return StringArray.create({ values: [] })
		}

		if (!URL.canParse(baseUrl)) {
			return StringArray.create({ values: [] })
		}

		const config: AxiosRequestConfig = {
			headers: {
				...(providerConfig.headers ?? {}),
				...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
			},
		}

		const response = await axios.get(`${baseUrl}/models`, { ...config, ...getAxiosSettings() })
		const modelsArray = response.data?.data?.map((model: any) => model.id) || []
		let models = [...new Set<string>(modelsArray)]

		try {
			const modelsPath = path.join(require("os").homedir(), ".cline", "data", "settings", "models.json")
			if (fs.existsSync(modelsPath)) {
				const modelsState = JSON.parse(fs.readFileSync(modelsPath, "utf8"))
				const providerIdToLookUp = request.providerId || "openai-compatible"
				const configuredProvider = modelsState?.providers?.[providerIdToLookUp]

				if (configuredProvider && configuredProvider.models) {
					const configuredModelIds = Object.keys(configuredProvider.models)
					if (configuredModelIds.length > 0) {
						models = models.filter((id) => configuredModelIds.includes(id))
						for (const cid of configuredModelIds) {
							if (!models.includes(cid)) {
								models.push(cid)
							}
						}
					}
				}
			}
		} catch (e) {
			Logger.error("Error reading models.json", e)
		}

		return StringArray.create({ values: models })
	} catch (error) {
		Logger.error("Error fetching OpenAI models:", error)
		return StringArray.create({ values: [] })
	}
}
