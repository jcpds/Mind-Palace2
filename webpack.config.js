const path = require('path');
const HtmlWebpackPlugin = require("html-webpack-plugin");
const webpack = require('webpack');

// Load .env so we can inject non-secret Auth0 config into the browser bundle.
require('dotenv').config();

// AUTH0_ISSUER_BASE_URL is like: https://YOUR_TENANT.us.auth0.com
// The Auth0 SPA SDK expects the domain/issuer host (without protocol).
const auth0IssuerBaseUrl = process.env.AUTH0_ISSUER_BASE_URL || "";
let auth0Domain = "";
try {
  auth0Domain = auth0IssuerBaseUrl ? new URL(auth0IssuerBaseUrl).host : "";
} catch (e) {
  auth0Domain = "";
}

module.exports = {
  mode: 'development',
  entry: './src/index.js', 
  output: {
    filename: 'bundle.js',
    path: path.resolve(__dirname, 'dist'),
    clean: true,
  },
  plugins: [
    new HtmlWebpackPlugin({
      template: "./src/index.html",
    }),
    new webpack.DefinePlugin({
      __AUTH0_DOMAIN__: JSON.stringify(auth0Domain),
      __AUTH0_CLIENT_ID__: JSON.stringify(process.env.AUTH0_CLIENT_ID || ""),
      __AUTH0_BASE_URL__: JSON.stringify(process.env.AUTH0_BASE_URL || ""),
    }),
  ],
  devServer: {
    static: {
      directory: path.resolve(__dirname, "dist"),
    },
    // Ensure deep links like /callback serve index.html (single-page app routing)
    historyApiFallback: true,
    // Keep the dev URL stable so it matches Auth0 callback/logout settings.
    port: 8080,
    open: true,
    hot: true,
    liveReload: true,
  },
  module: {
    rules: [
      {
        test: /\.css$/i,
        use: ['style-loader', 'css-loader'],
      },
      {
        test: /\.(ttf|woff|woff2)$/i,
        type: 'asset/resource',
        generator: {
          filename: 'assets/fonts/[name][ext]',
        },
      },
      {
        test: /\.(png|svg|jpg|jpeg|gif)$/i,
        type: 'asset/resource',
      },
      {
        test: /\.js$/,
        exclude: /node_modules/,
        use: {
          loader: 'babel-loader',
          options: { presets: ['@babel/preset-env'] }
        }
      }
    ],
},
}