import '@ant-design/v5-patch-for-react-19'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { HashRouter } from 'react-router-dom'
import { App as AntApp, ConfigProvider } from 'antd'
import App from './App'
import { store } from './store'
import { theme } from './theme'
import './styles.css'

// HashRouter: an S3 website bucket cannot rewrite deep links to index.html,
// so routes live behind '#/...' and every URL stays shareable without CloudFront.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <ConfigProvider theme={theme}>
        <AntApp>
          <HashRouter>
            <App />
          </HashRouter>
        </AntApp>
      </ConfigProvider>
    </Provider>
  </StrictMode>,
)
