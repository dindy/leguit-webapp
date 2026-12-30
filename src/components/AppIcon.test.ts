import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import AppIcon from './AppIcon.vue'

// Vérifie les propriétés des SVG lors du changement d'icône.
it('renders decorative icons without distortion or duplicate SVG ids', async () => {
  const wrapper = mount(AppIcon, { props: { name: 'arrowLeft' } })

  expect(wrapper.attributes('aria-hidden')).toBe('true')
  expect(wrapper.get('svg').attributes('preserveAspectRatio')).toBe('xMidYMid meet')
  expect(wrapper.find('[id]').exists()).toBe(false)
  expect(wrapper.get('svg').attributes('viewBox')).toBe('0 0 38.6105 19.5')

  await wrapper.setProps({ name: 'star' })
  expect(wrapper.get('svg').attributes('viewBox')).toBe('0 0 39.5 37.5')
  expect(wrapper.find('[id]').exists()).toBe(false)
})
