// Windows limits file paths to 260 characters, and React Native's autolinked C++ build nests object
// files deep enough to cross it. Two fixes, applied only when building on Windows:
// 1. move the app's CMake staging folder to a short path;
// 2. lower CMAKE_OBJECT_PATH_MAX so CMake replaces over-long object paths with a short hash.
const { withAppBuildGradle } = require('expo/config-plugins')

const MARKER = '// barkley: short CMake staging path'

/** @param {import('expo/config').ExpoConfig} config */
module.exports = function withShortNativeBuildPath(config, { stagingDir = 'C:/cxx/barkley' } = {}) {
  return withAppBuildGradle(config, (mod) => {
    if (mod.modResults.contents.includes(MARKER)) return mod
    const snippet = [
      '',
      MARKER,
      "if (System.getProperty('os.name').toLowerCase().contains('windows')) {",
      '    android {',
      '        defaultConfig {',
      '            externalNativeBuild {',
      '                cmake {',
      "                    arguments '-DCMAKE_OBJECT_PATH_MAX=240'",
      '                }',
      '            }',
      '        }',
      '        externalNativeBuild {',
      '            cmake {',
      `                buildStagingDirectory = file('${stagingDir}')`,
      '            }',
      '        }',
      '    }',
      '}',
      '',
    ].join('\n')
    mod.modResults.contents = `${mod.modResults.contents}${snippet}`
    return mod
  })
}
