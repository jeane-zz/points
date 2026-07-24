import {
  CheckinProject,
  CheckinCategory,
  fetchCheckinData,
  saveProject,
  deleteProject,
  saveCategory,
  deleteCategory,
  saveProjectOrder,
  CATEGORY_COLORS,
  PRESET_CATEGORIES,
  MAX_CUSTOM_CATEGORIES,
  MAX_CUSTOM_PROJECTS,
} from '../../utils/checkin'

Page({
  data: {
    categories: [] as CheckinCategory[],
    projects: [] as CheckinProject[],
    categoryColors: CATEGORY_COLORS,
    presetCategories: PRESET_CATEGORIES,
    hasCustomCategories: false,
    hasCustomProjects: false,

    // 弹窗状态
    showCategoryModal: false,
    editingCategory: null as CheckinCategory | null,
    categoryNameInput: '',
    selectedColor: CATEGORY_COLORS[0],

    showProjectModal: false,
    editingProject: null as CheckinProject | null,
    projectNameInput: '',
    projectType: 'once' as 'once' | 'multi',
    projectCategoryId: '',
    projectCategoryIndex: 0,
    projectCategoryName: '',

    reorderMode: false,

    loading: false,
  },

  async onShow() {
    await this.loadData()
  },

  async loadData() {
    this.setData({ loading: true })
    try {
      const data = await fetchCheckinData(true)
      const hasCustomCategories = data.categories.some((c: CheckinCategory) => c.isCustom)
      const hasCustomProjects = data.projects.some((p: CheckinProject) => !p.isPreset)
      this.setData({
        categories: data.categories,
        projects: data.projects,
        hasCustomCategories,
        hasCustomProjects,
      })
    } catch (e) {
      wx.showToast({ title: (e as Error).message || '加载失败', icon: 'none' })
    } finally {
      this.setData({ loading: false })
    }
  },

  onGoBack() {
    wx.navigateBack()
  },

  // ---------- 分类管理 ----------
  onAddCategory() {
    const customCount = this.data.categories.filter((c) => c.isCustom).length
    if (customCount >= MAX_CUSTOM_CATEGORIES) {
      wx.showToast({ title: `最多 ${MAX_CUSTOM_CATEGORIES} 个自定义分类`, icon: 'none' })
      return
    }
    this.setData({
      showCategoryModal: true,
      editingCategory: null,
      categoryNameInput: '',
      selectedColor: CATEGORY_COLORS[0],
    })
  },

  onEditCategory(event: any) {
    const category = event.currentTarget.dataset.item as CheckinCategory
    this.setData({
      showCategoryModal: true,
      editingCategory: category,
      categoryNameInput: category.name,
      selectedColor: category.isCustom ? category.color : CATEGORY_COLORS[0],
    })
  },

  onCategoryNameInput(event: any) {
    this.setData({ categoryNameInput: event.detail.value })
  },

  onSelectColor(event: any) {
    this.setData({ selectedColor: event.currentTarget.dataset.color })
  },

  onCloseCategoryModal() {
    this.setData({ showCategoryModal: false })
  },

  async onSaveCategory() {
    const { editingCategory, categoryNameInput, selectedColor } = this.data
    const name = categoryNameInput.trim()
    if (!name) {
      wx.showToast({ title: '请输入分类名称', icon: 'none' })
      return
    }

    try {
      await saveCategory({
        _id: editingCategory ? editingCategory._id : undefined,
        name,
        color: editingCategory && !editingCategory.isCustom ? undefined : selectedColor,
        isCustom: editingCategory ? editingCategory.isCustom : true,
      })
      this.setData({ showCategoryModal: false })
      await this.loadData()
    } catch (e) {
      wx.showToast({ title: (e as Error).message || '保存失败', icon: 'none' })
    }
  },

  onDeleteCategory(event: any) {
    const category = event.currentTarget.dataset.item as CheckinCategory
    if (!category.isCustom) {
      wx.showToast({ title: '预定义分类不可删除', icon: 'none' })
      return
    }
    wx.showModal({
      title: '删除分类',
      content: `确定删除「${category.name}」吗？关联该项目分类的项目需先调整分类。`,
      confirmColor: '#FF7A93',
      success: async (res) => {
        if (res.confirm) {
          try {
            await deleteCategory(category._id)
            await this.loadData()
          } catch (e) {
            wx.showToast({ title: (e as Error).message || '删除失败', icon: 'none' })
          }
        }
      },
    })
  },

  // ---------- 项目管理 ----------
  onAddProject() {
    const customCount = this.data.projects.filter((p) => !p.isPreset).length
    if (customCount >= MAX_CUSTOM_PROJECTS) {
      wx.showToast({ title: `最多 ${MAX_CUSTOM_PROJECTS} 个自定义项目`, icon: 'none' })
      return
    }
    const defaultCategory = this.data.categories[0] || PRESET_CATEGORIES[0]
    const categoryId = defaultCategory ? defaultCategory._id : 'other'
    const { index, name } = this._findCategoryInfo(categoryId)
    this.setData({
      showProjectModal: true,
      editingProject: null,
      projectNameInput: '',
      projectType: 'once',
      projectCategoryId: categoryId,
      projectCategoryIndex: index,
      projectCategoryName: name,
    })
  },

  onEditProject(event: any) {
    const project = event.currentTarget.dataset.item as CheckinProject
    const { index, name } = this._findCategoryInfo(project.categoryId)
    this.setData({
      showProjectModal: true,
      editingProject: project,
      projectNameInput: project.name,
      projectType: project.type,
      projectCategoryId: project.categoryId,
      projectCategoryIndex: index,
      projectCategoryName: name,
    })
  },

  onProjectNameInput(event: any) {
    this.setData({ projectNameInput: event.detail.value })
  },

  onProjectTypeChange(event: any) {
    this.setData({ projectType: event.detail.value })
  },

  onProjectCategoryChange(event: any) {
    const idx: number = event.detail.value
    const categories = this.data.categories
    const category = categories[idx]
    if (category) {
      this.setData({
        projectCategoryId: category._id,
        projectCategoryIndex: idx,
        projectCategoryName: category.name,
      })
    }
  },

  onCloseProjectModal() {
    this.setData({ showProjectModal: false })
  },

  async onSaveProject() {
    const { editingProject, projectNameInput, projectType, projectCategoryId } = this.data
    const name = projectNameInput.trim()
    if (!name) {
      wx.showToast({ title: '请输入项目名称', icon: 'none' })
      return
    }

    try {
      await saveProject({
        _id: editingProject ? editingProject._id : undefined,
        name,
        type: projectType,
        categoryId: projectCategoryId,
      })
      this.setData({ showProjectModal: false })
      await this.loadData()
    } catch (e) {
      wx.showToast({ title: (e as Error).message || '保存失败', icon: 'none' })
    }
  },

  onDeleteProject(event: any) {
    const project = event.currentTarget.dataset.item as CheckinProject
    if (project.isPreset) {
      wx.showToast({ title: '预置项目不可删除', icon: 'none' })
      return
    }
    wx.showModal({
      title: '删除项目',
      content: `确定删除「${project.name}」吗？历史打卡记录仍会保留。`,
      confirmColor: '#FF7A93',
      success: async (res) => {
        if (res.confirm) {
          try {
            await deleteProject(project._id)
            await this.loadData()
          } catch (e) {
            wx.showToast({ title: (e as Error).message || '删除失败', icon: 'none' })
          }
        }
      },
    })
  },

  async onToggleProjectEnabled(event: any) {
    const project = event.currentTarget.dataset.item as CheckinProject
    try {
      await saveProject({
        _id: project._id,
        name: project.name,
        type: project.type,
        categoryId: project.categoryId,
        enabled: !project.enabled,
      })
      await this.loadData()
    } catch (e) {
      wx.showToast({ title: '保存失败', icon: 'none' })
    }
  },

  onToggleReorder() {
    this.setData({ reorderMode: !this.data.reorderMode })
  },

  async onMoveProject(event: any) {
    const { index, direction } = event.currentTarget.dataset
    const projects = this.data.projects.slice()
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= projects.length) return

    const temp = projects[index]
    projects[index] = projects[targetIndex]
    projects[targetIndex] = temp

    try {
      await saveProjectOrder(projects.map((p) => p._id))
      this.setData({ projects })
    } catch (e) {
      wx.showToast({ title: '排序失败', icon: 'none' })
    }
  },

  getCategoryOptions(): CheckinCategory[] {
    return this.data.categories
  },

  _findCategoryInfo(categoryId: string): { index: number; name: string } {
    const categories = this.data.categories
    const preset = PRESET_CATEGORIES
    const all = categories.length > 0 ? categories : preset
    const idx = all.findIndex((c) => c._id === categoryId)
    if (idx >= 0) {
      return { index: idx, name: all[idx].name }
    }
    // fallback to first category or preset
    const fallback = all[0] || preset[0]
    return { index: 0, name: fallback ? fallback.name : '' }
  },
})
