import React, { Component } from "react";
import {connect} from "react-redux";
import context from "../stores/context";
import PropTypes from "prop-types";
import * as actions from "../actions";
import {immutableEqual} from "../utils/stuff";
import {bindActionCreators} from "../utils/reactUtils";


class Query extends Component {
  static propTypes = {
    config: PropTypes.object.isRequired,
    onChange: PropTypes.func,
    onInit: PropTypes.func,
    renderBuilder: PropTypes.func,
    tree: PropTypes.any, //instanceOf(Immutable.Map)
    //dispatch: PropTypes.func.isRequired,
    //__lastAction
    //getMemoizedTree: PropTypes.func.isRequired,
    //getBasicConfig: PropTypes.func.isRequired,
    //sanitizeTree
  };

  constructor(props) {
    super(props);
    // For preventive validation (tree and config consistency)
    const validatedTree = props.getMemoizedTree(props.config, props.tree, undefined, props.sanitizeTree);
    const actions = Query.createActions(props);
    this.state = {
      config: props.config,
      tree: props.tree,
      dispatch: props.dispatch,
      validatedTree,
      actions,
    };

    const basicConfig = props.getBasicConfig(props.config);
    props.onInit && props.onInit(validatedTree, basicConfig, undefined, actions);
  }

  static createActions(props) {
    const {config, dispatch} = props;
    return bindActionCreators({...actions.tree, ...actions.group, ...actions.rule}, config, dispatch);
  }

  static getDerivedStateFromProps(props, state) {
    const configChanged = props.config !== state.config;
    const treeChanged = props.tree !== state.tree;
    const dispatchChanged = props.dispatch !== state.dispatch;
    if (!configChanged && !treeChanged && !dispatchChanged) {
      return null;
    }

    // When config changes, the validated tree dispatched by QueryContainer
    // may not have reached the connected Query yet.
    const validatedTree = configChanged
      ? props.getMemoizedTree(props.config, props.tree, state.config)
      : treeChanged ? props.tree : state.validatedTree;

    return {
      config: props.config,
      tree: props.tree,
      dispatch: props.dispatch,
      validatedTree,
      actions: configChanged || dispatchChanged ? Query.createActions(props) : state.actions,
    };
  }

  componentDidUpdate(prevProps, prevState) {
    const {validatedTree, actions} = this.state;
    const {onChange, config, getBasicConfig, __lastAction} = this.props;
    // Only notify after React commits the tree, not during render/SCU.
    if (!immutableEqual(validatedTree, prevState.validatedTree)) {
      onChange && onChange(validatedTree, getBasicConfig(config), __lastAction, actions);
    }
  }

  render() {
    const {config, renderBuilder, dispatch} = this.props;
    const {validatedTree, actions} = this.state;
    const builderProps = {
      tree: validatedTree,
      actions,
      config: config,
      dispatch: dispatch,
    };

    return renderBuilder(builderProps);
  }
}


const ConnectedQuery = connect(
  (state) => {
    return {
      tree: state.tree,
      __lastAction: state.__lastAction,
    };
  },
  null,
  null,
  {
    context
  }
)(Query);
ConnectedQuery.displayName = "ConnectedQuery";


export default ConnectedQuery;
