const { withAppBuildGradle, withMainApplication, withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const MODULE_KT = `package com.womup.customerapp

import com.android.installreferrer.api.InstallReferrerClient
import com.android.installreferrer.api.InstallReferrerStateListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap

class InstallReferrerModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "InstallReferrerModule"

  @ReactMethod
  fun getInstallReferrer(promise: Promise) {
    var settled = false
    fun finish(map: WritableMap) {
      if (!settled) {
        settled = true
        promise.resolve(map)
      }
    }

    try {
      val client = InstallReferrerClient.newBuilder(reactApplicationContext).build()
      client.startConnection(object : InstallReferrerStateListener {
        override fun onInstallReferrerSetupFinished(responseCode: Int) {
          val map = Arguments.createMap()
          map.putInt("responseCode", responseCode)
          try {
            android.util.Log.d("WomupReferrer", "Response code: $responseCode")
            if (responseCode == InstallReferrerClient.InstallReferrerResponse.OK) {
              val referrerUrl = client.installReferrer?.installReferrer ?: ""
              android.util.Log.d("WomupReferrer", "Raw referrer: $referrerUrl")
              map.putString("referrer", referrerUrl)
            } else {
              map.putString("referrer", "")
            }
          } catch (e: Exception) {
            android.util.Log.w("WomupReferrer", "Read error: \${e.message}")
            map.putString("referrer", "")
          } finally {
            try {
              client.endConnection()
            } catch (_: Exception) {}
          }
          finish(map)
        }

        override fun onInstallReferrerServiceDisconnected() {
          android.util.Log.w("WomupReferrer", "Service disconnected before response")
          val map = Arguments.createMap()
          map.putInt("responseCode", -1)
          map.putString("referrer", "")
          finish(map)
        }
      })
    } catch (e: Exception) {
      android.util.Log.w("WomupReferrer", "Setup error: \${e.message}")
      val map = Arguments.createMap()
      map.putInt("responseCode", -2)
      map.putString("referrer", "")
      finish(map)
    }
  }
}
`;

const PACKAGE_KT = `package com.womup.customerapp

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class InstallReferrerPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(InstallReferrerModule(reactContext))

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
    emptyList()
}
`;

module.exports = function withInstallReferrer(config) {
  config = withAppBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes('com.android.installreferrer:installreferrer')) {
      cfg.modResults.contents = cfg.modResults.contents.replace(
        /dependencies\s*\{/,
        `dependencies {\n    implementation("com.android.installreferrer:installreferrer:2.2")`,
      );
    }
    return cfg;
  });

  config = withMainApplication(config, (cfg) => {
    if (!cfg.modResults.contents.includes('InstallReferrerPackage()')) {
      cfg.modResults.contents = cfg.modResults.contents.replace(
        /PackageList\(this\)\.packages\.apply\s*\{/,
        `PackageList(this).packages.apply {\n              add(InstallReferrerPackage())`,
      );
    }
    return cfg;
  });

  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const dir = path.join(
        cfg.modRequest.platformProjectRoot,
        'app/src/main/java/com/womup/customerapp',
      );
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'InstallReferrerModule.kt'), MODULE_KT);
      fs.writeFileSync(path.join(dir, 'InstallReferrerPackage.kt'), PACKAGE_KT);
      return cfg;
    },
  ]);

  return config;
};
